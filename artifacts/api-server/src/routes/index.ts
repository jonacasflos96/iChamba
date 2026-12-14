import portraitsRouter from "./portraits";
import demoInbox from "./demo-inbox";
import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import techniciansRouter from "./technicians";
import quoteRequestsRouter from "./quote-requests";
import myRequestsRouter from "./my-requests";
import adminRouter from "./admin";
import ratingsRouter from "./ratings";
import publicObjectsRouter from "./public-objects";
import messagesRouter from "./messages";
import myJobsRouter from "./my-jobs";
import testimonialsRouter from "./testimonials";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(portraitsRouter);
router.use(techniciansRouter);
router.use(testimonialsRouter);
router.use(quoteRequestsRouter);
router.use(myRequestsRouter);
router.use(myJobsRouter);
router.use(messagesRouter);
router.use("/admin/demo",demoInbox);
router.use(adminRouter);
router.use(ratingsRouter);
router.use(publicObjectsRouter);

export default router;
