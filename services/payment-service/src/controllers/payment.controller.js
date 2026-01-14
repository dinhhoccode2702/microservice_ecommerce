import { stripe } from "../lib/stripe.js";
import { serviceClient } from "../lib/serviceClient.js";

// Tạo checkout session
export const createCheckoutSession = async (req, res) => {
    try {
        const { products, couponCode } = req.body;
        const userId = req.user._id;

        if (!Array.isArray(products) || products.length === 0) {
            return res.status(400).json({ message: "Invalid products" });
        }

        let totalAmount = 0;

        // Tạo line items cho Stripe
        const lineItems = products.map(product => {
            const amount = Math.round(product.price * 100); // Stripe dùng cents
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

        // Xử lý coupon
        let coupon = null;
        if (couponCode) {
            // Validate coupon qua Coupon Service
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

        // Tạo Stripe session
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

        // Tặng coupon nếu mua >= $200
        if (totalAmount >= 20000) {
            await serviceClient.createGiftCoupon(userId);
        }

        res.json({ id: session.id, totalAmount: totalAmount / 100 });

    } catch (error) {
        console.error("Checkout error:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

// Helper: Tạo Stripe coupon
async function createStripeCoupon(discountPercentage) {
    const coupon = await stripe.coupons.create({
        percent_off: discountPercentage,
        duration: "once"
    });
    return coupon.id;
}

// Xử lý checkout thành công
export const checkoutSuccess = async (req, res) => {
    try {
        const { sessionId } = req.body;
        const userId = req.user._id;

        // Lấy session từ Stripe
        const session = await stripe.checkout.sessions.retrieve(sessionId);

        if (session.payment_status === "paid") {
            // Deactivate coupon nếu có
            if (session.metadata.couponCode) {
                await serviceClient.deactivateCoupon(
                    session.metadata.couponCode,
                    userId
                );
            }

            // Parse products từ metadata
            const products = JSON.parse(session.metadata.products);

            // Tạo order qua Order Service
            const order = await serviceClient.createOrder({
                userId,
                products: products.map(p => ({
                    productId: p.id,
                    quantity: p.quantity,
                    price: p.price
                })),
                totalAmount: session.amount_total / 100,
                stripeSessionId: sessionId
            });

            // Cập nhật sales count cho mỗi product
            for (const product of products) {
                await serviceClient.updateProductSales(product.id, product.quantity);
            }

            // Clear cart
            await serviceClient.clearCart(userId);

            res.json({
                success: true,
                message: "Payment successful",
                orderId: order._id
            });
        } else {
            res.status(400).json({ message: "Payment not completed" });
        }

    } catch (error) {
        console.error("Checkout success error:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};