import { Router } from "express";
import { homePage, aboutPage, testErrorPage } from "./index.js";
import { trainsPage } from "./trains.js";
import railTripsRouter from "./trips.js";
import { bookingsAdminPage } from "../controllers/bookings.js";
import { requirePageLogin, requirePageRole } from "../middleware/auth.js";
import { getTripsAdminPage } from "../controllers/trips.js";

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

// Protected User Admin Page; keep /users-admin for existing links.
router.get(
  ["/users", "/users-admin"],
  requirePageLogin,
  (req, res) => {
    return res.render("users-admin", {
      title: "User Admin",
      currentUser: req.user,
    });
  }
);

router.get("/dashboard", requirePageLogin, (req, res) => {
  if (req.user.role === "admin") {
    return res.redirect("/admin");
  }

  return res.render("dashboard", {
    title: "User Dashboard",
  });
});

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

router.get("/trips-admin", requirePageRole("admin"), getTripsAdminPage);

// Test 500 error page
router.get("/500", testErrorPage);

export default router;