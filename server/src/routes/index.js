import express from 'express';
import { getHealth, getReadiness } from '../controllers/healthController.js';
import ProductRoutesAdmin from "../routes/admin/product.routes.js"
import ProductRoutesClient from "../routes/client/product.routes.js"
import CartClient from "../routes/client/cart.routes.js"
import orderClientRoutes from "../routes/client/order.routes.js"
import orderAdminRoutes from "../routes/admin/order.routes.js"
import authAdminRoutes from "../routes/admin/auth.routes.js"
import { adminAuth } from '../middleware/adminAuth.js';
import authClientRoutes from "./client/auth.routes.js"
import userClientRoutes from "../routes/client/user.routes.js"
import { userAuth } from '../middleware/userAuth.js';
const router = express.Router();

// Kiểm tra trạng thái server
router.get('/health', getHealth);
router.get('/ready', getReadiness);

// Routes admin
router.use("/admin/auth",authAdminRoutes)
router.use("/admin/product",adminAuth,ProductRoutesAdmin)
router.use("/admin/order",adminAuth,orderAdminRoutes)

// Routes client
router.use("/auth",authClientRoutes)
router.use("/product",ProductRoutesClient)
router.use("/cart",userAuth,CartClient)
router.use("/order",userAuth,orderClientRoutes)
router.use("/user",userAuth,userClientRoutes)
export default router;
