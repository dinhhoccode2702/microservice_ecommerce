import stripe from "../lib/stripe.js";
import { publishEvent, TOPICS } from "../../shared/kafka.js";

export const createCheckoutSession = async (req, res) => {
    try {
        const { products, couponCode } = req.body;
        const userId = req.user._id;

        if (!Array.isArray(products) || products.length === 0) {
            return res.status(400).json({ message: "Invalid products" });
        }

        let totalAmount = 0;

        const lineItems = products.map(product => {
            const amount = Math.round(product.price * 100);
            totalAmount += amount * product.quantity;

            return {
                price_data: {
                    currency: "usd",
                    product_data: {
                        name: product.name,
                        images: [product.image]
                    },
                    unit_amount: amount
                },
                quantity: product.quantity
            };
        });

        let coupon = null;
        if (couponCode) {
            const couponRes = await fetch(
                `${process.env.COUPON_SERVICE_URL}/api/coupons/internal/validate`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ code: couponCode, userId })
                }
            );
            
            if (couponRes.ok) {
                coupon = await couponRes.json();
                totalAmount -= Math.round(totalAmount * coupon.discountPercentage / 100);
            }
        }

        const session = await stripe.checkout.sessions.create({
            payment_method_types: ["card"],
            line_items: lineItems,
            mode: "payment",
            success_url: `${process.env.CLIENT_URL}/purchase-success?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.CLIENT_URL}/purchase-cancel`,
            discounts: coupon ? [{
                coupon: await createStripeCoupon(coupon.discountPercentage)
            }] : [],
            metadata: {
                userId,
                couponCode: couponCode || "",
                products: JSON.stringify(
                    products.map(p => ({
                        id: p._id,
                        quantity: p.quantity,
                        price: p.price
                    }))
                )
            }
        });

        await publishEvent(TOPICS.PAYMENT_INITIATED, {
            type: 'payment.initiated',
            userId,
            sessionId: session.id,
            amount: totalAmount / 100,
            products: products.map(p => ({
                productId: p._id,
                quantity: p.quantity,
                price: p.price
            })),
            couponCode: couponCode || null,
        });

        res.json({ id: session.id, totalAmount: totalAmount / 100 });

    } catch (error) {
        console.error("Checkout error:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

async function createStripeCoupon(discountPercentage) {
    const coupon = await stripe.coupons.create({
        percent_off: discountPercentage,
        duration: "once"
    });
    return coupon.id;
}

export const checkoutSuccess = async (req, res) => {
    try {
        const { sessionId } = req.body;
        const userId = req.user._id;

        const session = await stripe.checkout.sessions.retrieve(sessionId);

        if (session.payment_status === "paid") {
            const products = JSON.parse(session.metadata.products);

            await publishEvent(TOPICS.PAYMENT_COMPLETED, {
                type: 'payment.completed',
                userId,
                sessionId,
                stripeSessionId: sessionId,
                products: products.map(p => ({
                    productId: p.id,
                    quantity: p.quantity,
                    price: p.price
                })),
                totalAmount: session.amount_total / 100,
                couponCode: session.metadata.couponCode || null,
            });

            res.json({
                success: true,
                message: "Payment successful - Order is being processed",
            });
        } else {
            await publishEvent(TOPICS.PAYMENT_FAILED, {
                type: 'payment.failed',
                userId,
                sessionId,
                reason: 'Payment not completed',
            });

            res.status(400).json({ message: "Payment not completed" });
        }

    } catch (error) {
        console.error("Checkout success error:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};
