import express from "express" 
import { userAuth } from "../../middleware/userAuth.js"

import { changePassword, forgotPassword, loginCustomer, logoutCustomer, registerCustomer, resetPassword } from "../../controllers/client/auth.controller.js"
const router = express.Router()
router.post("/register",registerCustomer)
router.post("/login",loginCustomer)
router.patch("/password",userAuth,changePassword)
router.post("/logout",userAuth,logoutCustomer)
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
export default router
