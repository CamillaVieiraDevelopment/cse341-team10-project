import { Router } from "express";
import { homePage, aboutPage, testErrorPage } from "./index.js";
import { trainsPage } from "./trains.js";
import railTripsRouter from "./trips.js";
import { bookingsAdminPage } from "../controllers/bookings.js";
import { requirePageRole, requirePageLogin} from "../middleware/auth.js";

const router = Router();

// Home page
router.get("/", homePage);

// Protected admin dashboard
router.get(
  "/admin",
  requirePageRole("admin"),
  (req, res) => {
    return res.render("admin-dashboard", {
      title: "Admin Dashboard",
    });
  }
);

// Protected User Admin Page
router.get(
  "/users-admin",
  requirePageLogin,
  (req, res) => {
    return res.render("users-admin", {
      title: "User Admin",
      currentUser: req.user,
    });
  }
);

// About page
router.get("/about", aboutPage);

// Trains page
router.get("/trains", trainsPage);

// Trips pages
router.use("/trips", railTripsRouter);

// Bookings admin page - ** as previously discussed any user can access the bookings-admin page but only admins can edit all bookings**
router.get(
  "/bookings-admin",
  requirePageLogin,
  bookingsAdminPage
);

// Test 500 error page
router.get("/500", testErrorPage);

export default router;