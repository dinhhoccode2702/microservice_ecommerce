import Order from "../models/order.model.js";
import { publishEvent, TOPICS } from "../../shared/kafka.js";

export const handlePaymentCompleted = async (event) => {
    try {
        console.log('[Order Service] Processing PAYMENT_COMPLETED event:', event.type);

        const { userId, products, totalAmount, stripeSessionId, couponCode } = event;

        const order = new Order({
            userId,
            products: products.map(p => ({
                productId: p.productId,
                quantity: p.quantity,
                price: p.price
            })),
            totalAmount,
            stripeSessionId,
            status: "completed"
        });

        await order.save();
        console.log(`[Order Service] Order created successfully: ${order._id}`);

        await publishEvent(TOPICS.ORDER_COMPLETED, {
            type: 'order.completed',
            orderId: order._id.toString(),
            userId,
            products: products.map(p => ({
                productId: p.productId,
                quantity: p.quantity,
                price: p.price
            })),
            totalAmount,
            couponCode: couponCode || null,
        });

        return order;

    } catch (error) {
        console.error('[Order Service] Error handling PAYMENT_COMPLETED:', error.message);
        throw error;
    }
};
