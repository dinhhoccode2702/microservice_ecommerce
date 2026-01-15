import jwt from "jsonwebtoken";

export const protectRoute = async (req, res, next) => {
    try {
        const accessToken = req.cookies.accessToken;
        
        if (!accessToken) {
            return res.status(401).json({ message: "Unauthorized - No token" });
        }

        const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
        
        req.user = { _id: decoded.userId, role: decoded.role };
        next();
    } catch (error) {
        return res.status(401).json({ message: "Unauthorized - Invalid token" });
    }
};

// Admin check 
export const adminRoute = async (req, res, next) => {
    try {
        const accessToken = req.cookies.accessToken;
        const decoded = jwt.verify(accessToken, process.env.JWT_SECRET);
        
        if (decoded.role !== "admin") {
            return res.status(403).json({ message: "Access denied - Admin only" });
        }
        
        req.user = { _id: decoded.userId, role: decoded.role };
        next();
    } catch (error) {
        return res.status(401).json({ message: "Unauthorized" });
    }
};