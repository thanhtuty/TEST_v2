import { validateId } from '../../middleware/validateId.js';
import express from "express"
import {cancelMyOrder, createOrder, getMyOrderDetail, getMyOrders} from "../../controllers/client/order.controller.js"
const router = express.Router()
router.param('id', validateId);
router.param('itemId', validateId);
router.post("/",createOrder);
router.get("/",getMyOrders)
router.get("/:id",getMyOrderDetail)
router.patch("/:id/cancel",cancelMyOrder)
export default router
