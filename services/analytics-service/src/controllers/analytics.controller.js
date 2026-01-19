import axios from "axios";

const ORDER_SERVICE_URL = process.env.ORDER_SERVICE_URL || 'http://order-service:3005';
const PRODUCT_SERVICE_URL = process.env.PRODUCT_SERVICE_URL || 'http://product-service:3002';
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:3001';

// Helper function to make internal requests
const internalRequest = async (url) => {
    const response = await axios.get(url, { timeout: 5000 });
    return response.data;
};

export const getAnalyticsData = async (req, res) => {
    try {
        // Get data from services
        const [ordersRes, productsRes] = await Promise.all([
            internalRequest(`${ORDER_SERVICE_URL}/api/orders/internal/all`).catch(() => ({ orders: [] })),
            internalRequest(`${PRODUCT_SERVICE_URL}/api/products`).catch(() => ({ products: [] }))
        ]);

        const orders = ordersRes.orders || ordersRes || [];
        const products = productsRes.products || productsRes || [];

        const analyticsData = {
            users: 0,
            products: products.length,
            totalSales: orders.length,
            totalRevenue: orders.reduce((sum, order) => sum + (order.totalAmount || 0), 0)
        };

        res.json({ analyticsData });

    } catch (error) {
        console.error("Analytics error:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const getDailySalesData = async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        const end = endDate ? new Date(endDate) : new Date();
        const start = startDate 
            ? new Date(startDate) 
            : new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);

        // Get orders
        const ordersRes = await internalRequest(
            `${ORDER_SERVICE_URL}/api/orders/internal/all?startDate=${start.toISOString()}&endDate=${end.toISOString()}`
        ).catch(() => ({ orders: [] }));

        const orders = ordersRes.orders || ordersRes || [];

        // Group by date
        const dailySalesMap = {};
        
        orders.forEach(order => {
            const date = new Date(order.createdAt).toISOString().split("T")[0];
            
            if (!dailySalesMap[date]) {
                dailySalesMap[date] = { sales: 0, revenue: 0 };
            }
            
            dailySalesMap[date].sales += 1;
            dailySalesMap[date].revenue += order.totalAmount || 0;
        });

        const dailySalesData = Object.entries(dailySalesMap)
            .map(([date, data]) => ({
                date,
                sales: data.sales,
                revenue: data.revenue
            }))
            .sort((a, b) => new Date(a.date) - new Date(b.date));

        res.json({ dailySalesData });

    } catch (error) {
        console.error("Daily sales error:", error);
        res.status(500).json({ message: "Server error", error: error.message });
    }
};

export const getTopProducts = async (req, res) => {
    try {
        const productsRes = await internalRequest(`${PRODUCT_SERVICE_URL}/api/products`).catch(() => ({ products: [] }));
        const products = productsRes.products || productsRes || [];
        
        const topProducts = products
            .sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0))
            .slice(0, 10)
            .map(p => ({
                name: p.name,
                sales: p.salesCount || 0,
                revenue: (p.salesCount || 0) * p.price
            }));

        res.json({ topProducts });

    } catch (error) {
        res.status(500).json({ message: "Server error", error: error.message });
    }
};