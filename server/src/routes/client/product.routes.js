import { validateId } from '../../middleware/validateId.js';
import express from "express"
import { getAllProductClient, getProductClient } from "../../controllers/client/product.controller.js"
const router= express.Router()
router.param('id', validateId);
router.param('itemId', validateId);

router.get("/",getAllProductClient)
router.get("/:id",getProductClient)

export default router