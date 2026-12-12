import { Router, type IRouter } from "express";
import healthRouter from "./health";
import techniciansRouter from "./technicians";

const router: IRouter = Router();

router.use(healthRouter);
router.use(techniciansRouter);

export default router;
