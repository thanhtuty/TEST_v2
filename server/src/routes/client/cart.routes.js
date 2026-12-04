import express from "express"
import { addCartItem, createCart, deleteCartItem, getCart, updateCartItem } from "../../controllers/client/cart.controller.js";
const router= express.Router();
router.post("/", createCart)
router.get("/:id", getCart)

router.post("/:id/items", addCartItem)
router.patch("/:id/items/:itemId", updateCartItem)
router.delete("/:id/items/:itemId", deleteCartItem)
export default router;
