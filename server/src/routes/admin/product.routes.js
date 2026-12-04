import express from "express";
import { creatProduct, deleteProduct, getProduct, getProducts, updateProduct } from "../../controllers/admin/product.controller.js";
const router = express.Router();

router.get("/", getProducts);
router.get("/:id",getProduct);
router.post("/",creatProduct);
router.patch("/:id",updateProduct);
router.delete("/:id",deleteProduct);
export default router;