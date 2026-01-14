import { serviceClient } from "../lib/serviceClient.js";

export const getAnalyticsData = async (req, res) => {
    try {
        // Lấy data từ các services
        const [orders, products, usersCount] = await Promise.all([
            serviceClient.getAllOrders(),
            serviceClient.getAllProducts(),
            serviceClient.getUsersCount()
        ]);

        // Tính toán analytics
        const analyticsData = {
            users: usersCount,
            products: products.length,
            totalSales: orders.length,
            totalRevenue: orders.reduce((sum, order) => sum + order.totalAmount, 0)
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
        
        // Default: 7 ngày gần nhất
        const end = endDate ? new Date(endDate) : new Date();
        const start = startDate 
            ? new Date(startDate) 
            : new Date(end.getTime() - 7 * 24 * 60 * 60 * 1000);

        // Lấy orders trong khoảng thời gian
        const orders = await serviceClient.getAllOrders(
            start.toISOString(),
            end.toISOString()
        );

        // Group by date
        const dailySalesMap = {};
        
        orders.forEach(order => {
            const date = new Date(order.createdAt).toISOString().split("T")[0];
            
            if (!dailySalesMap[date]) {
                dailySalesMap[date] = { sales: 0, revenue: 0 };
            }
            
            dailySalesMap[date].sales += 1;
            dailySalesMap[date].revenue += order.totalAmount;
        });

        // Convert to array và sort theo ngày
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

// Top selling products
export const getTopProducts = async (req, res) => {
    try {
        const products = await serviceClient.getAllProducts();
        
        // Sort by sales count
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