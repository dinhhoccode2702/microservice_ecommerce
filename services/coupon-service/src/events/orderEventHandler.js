// Coupon Service - Order Event Handler
import Coupon from "../models/coupon.model.js";
import { publishEvent, TOPICS } from "../../../shared/kafka.js";

/**
 * Xử lý event ORDER_COMPLETED từ Order Service
 * Tặng gift coupon nếu order >= $200
 * Deactivate coupon nếu đã sử dụng
 */
export const handleOrderCompleted = async (event) => {
    try {
        console.log('[Coupon Service] Processing ORDER_COMPLETED event:', event.type);

        const { userId, totalAmount, couponCode } = event;

        // 1. Deactivate coupon nếu có sử dụng
        if (couponCode) {
            const coupon = await Coupon.findOneAndUpdate(
                { code: couponCode, userId },
                { isActive: false },
                { new: true }
            );

            if (coupon) {
                console.log(`[Coupon Service] Coupon deactivated: ${couponCode}`);
                
                await publishEvent(TOPICS.COUPON_USED, {
                    type: 'coupon.used',
                    userId,
                    couponCode,
                    orderId: event.orderId,
                });
            }
        }

        // 2. Tặng gift coupon nếu order >= $200
        if (totalAmount >= 200) {
            // Xóa coupon cũ của user (nếu có)
            await Coupon.findOneAndDelete({ userId });

            // Tạo coupon mới
            const newCoupon = new Coupon({
                code: "GIFT" + Math.random().toString(36).substring(2, 8).toUpperCase(),
                discountPercentage: 10,
                expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 ngày
                userId
            });

            await newCoupon.save();
            console.log(`[Coupon Service] Gift coupon created: ${newCoupon.code}`);

            await publishEvent(TOPICS.COUPON_CREATED, {
                type: 'coupon.created',
                userId,
                couponCode: newCoupon.code,
                discountPercentage: newCoupon.discountPercentage,
            });

            // Publish event to Worker để gửi email thông báo
            await publishEvent(TOPICS.EMAIL_SEND, {
                type: 'email.send',
                to: userId, // In reality, cần get email từ user
                subject: 'Gift Coupon - Thank you for your purchase!',
                template: 'gift-coupon',
                data: {
                    couponCode: newCoupon.code,
                    discount: newCoupon.discountPercentage,
                    expirationDate: newCoupon.expirationDate,
                }
            });
        }

    } catch (error) {
        console.error('[Coupon Service] Error handling ORDER_COMPLETED:', error.message);
        throw error;
    }
};
