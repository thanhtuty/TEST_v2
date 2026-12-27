import { validateId } from '../../middleware/validateId.js';
import express from "express"
import { getOrder, getOrders, updateOrderStatus } from "../../controllers/admin/order.controller.js"
const router = express.Router()
router.param('id', validateId);
router.param('itemId', validateId);
router.get("/",getOrders)
router.get("/:id",getOrder)
router.patch("/:id",updateOrderStatus)
export default router;