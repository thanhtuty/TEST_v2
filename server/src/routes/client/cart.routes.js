import { validateId } from '../../middleware/validateId.js';
import express from "express";
import {
  createCart,
  getCart,
  addCartItem,
  updateCartItem,
  deleteCartItem,
  clearCart,
} from "../../controllers/client/cart.controller.js";

const router = express.Router();
router.param('id', validateId);
router.param('itemId', validateId);
router.post("/", createCart);
router.get("/", getCart);
router.get("/:id", getCart);
router.post("/:id/items", addCartItem);
router.patch("/:id/items/:itemId", updateCartItem);
router.delete("/:id/items/:itemId", deleteCartItem);
router.delete("/:id/items", clearCart);
export default router;
