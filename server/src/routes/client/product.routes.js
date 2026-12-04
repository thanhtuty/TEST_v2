import express from "express"
import { getAllProductClient, getProductClient } from "../../controllers/client/product.controller.js"
const router= express.Router()

router.get("/",getAllProductClient)
router.get("/:id",getProductClient)

export default router