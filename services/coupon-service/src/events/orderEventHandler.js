import Coupon from "../models/coupon.model.js";
import { publishEvent, TOPICS } from "../../shared/kafka.js";

export const handleOrderCompleted = async (event) => {
    try {
        console.log('[Coupon Service] Processing ORDER_COMPLETED event:', event.type);

        const { userId, totalAmount, couponCode } = event;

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

        if (totalAmount >= 200) {
            await Coupon.findOneAndDelete({ userId });

            const newCoupon = new Coupon({
                code: "GIFT" + Math.random().toString(36).substring(2, 8).toUpperCase(),
                discountPercentage: 10,
                expirationDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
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

            await publishEvent(TOPICS.EMAIL_SEND, {
                type: 'email.send',
                to: userId,
                subject: 'Gift Coupon - Thank you for your purchase!',
                template: 'gift-coupon',
                data: {
                    couponCode: newCoupon.code,
                    discount: newCoupon.discountPercentage,
                    expirationDate: newCoupon.expirationDate,
                }
            });
        }

        return { success: true };

    } catch (error) {
        console.error('[Coupon Service] Error handling ORDER_COMPLETED:', error.message);
        throw error;
    }
};
