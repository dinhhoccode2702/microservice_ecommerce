// Order Service - Payment Event Handler
import Order from "../models/order.model.js";
import { publishEvent, TOPICS } from "../../../shared/kafka.js";

/**
 * Xử lý event PAYMENT_COMPLETED từ Payment Service
 * Tạo order mới khi payment thành công
 */
export const handlePaymentCompleted = async (event) => {
    try {
        console.log('[Order Service] Processing PAYMENT_COMPLETED event:', event.type);

        const { userId, products, totalAmount, stripeSessionId, couponCode } = event;

        // Tạo order mới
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

        // Publish ORDER_COMPLETED event → Coupon, Worker, Analytics services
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
