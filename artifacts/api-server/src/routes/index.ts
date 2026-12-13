import { Router, type IRouter } from "express";
import healthRouter from "./health";
import techniciansRouter from "./technicians";
import quoteRequestsRouter from "./quote-requests";
import adminRouter from "./admin";
import ratingsRouter from "./ratings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(techniciansRouter);
router.use(quoteRequestsRouter);
router.use(adminRouter);
router.use(ratingsRouter);

export default router;
