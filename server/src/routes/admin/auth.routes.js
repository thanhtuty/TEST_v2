import express from "express"
import { loginAdmin } from "../../controllers/admin/auth.controller.js"
import { logoutCustomer } from '../../controllers/client/auth.controller.js';
import { adminAuth } from '../../middleware/adminAuth.js';

const router = express.Router()
router.post("/login",loginAdmin)
router.post('/logout', adminAuth, logoutCustomer);

export default router
