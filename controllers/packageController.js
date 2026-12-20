import mongoose from "mongoose";
import Package from "../models/Package.js";
import Category from "../models/Category.js";
import Booking from "../models/Booking.js";

// Get All Available Packages (Public)
export const getPackages = async (req, res) => {
  try {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      sort,
      page = 1,
      limit = 9,
    } = req.query;

    const query = { isAvailable: true };

    if (search) {
      query.name = { $regex: search, $options: "i" };
    }

    if (category) {
      if (!mongoose.Types.ObjectId.isValid(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
      }

      query.category = category;
    }

    if (minPrice !== undefined || maxPrice !== undefined) {
      query.pricePerPerson = {};

      if (minPrice !== undefined) {
        query.pricePerPerson.$gte = Number(minPrice);
      }

      if (maxPrice !== undefined) {
        query.pricePerPerson.$lte = Number(maxPrice);
      }
    }

    const currentPage = Math.max(1, Number(page));
    const pageLimit = Math.min(50, Math.max(1, Number(limit)));

    const sortOption =
      sort === "low-to-high"
        ? { pricePerPerson: 1 }
        : sort === "high-to-low"
          ? { pricePerPerson: -1 }
          : { createdAt: -1 };

    const totalPackages = await Package.countDocuments(query);

    const packages = await Package.find(query)
      .populate("category", "name slug")
      .sort(sortOption)
      .skip((currentPage - 1) * pageLimit)
      .limit(pageLimit);

    res.status(200).json({
      success: true,
      totalPackages,
      totalPages: Math.ceil(totalPackages / pageLimit),
      currentPage,
      packages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get All Packages For Admin (Available + Unavailable)
export const getAdminPackages = async (req, res) => {
  try {
    const {
      search,
      category,
      status,
      sort,
      page = 1,
      limit = 20,
    } = req.query;

    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { businessName: { $regex: search, $options: "i" } },
        { slug: { $regex: search, $options: "i" } },
      ];
    }

    if (category) {
      if (!mongoose.Types.ObjectId.isValid(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid category ID",
        });
      }

      query.category = category;
    }

    if (status === "available") {
      query.isAvailable = true;
    } else if (status === "unavailable") {
      query.isAvailable = false;
    }

    const currentPage = Math.max(1, Number(page));
    const pageLimit = Math.min(100, Math.max(1, Number(limit)));

    const sortOption =
      sort === "low-to-high"
        ? { pricePerPerson: 1 }
        : sort === "high-to-low"
          ? { pricePerPerson: -1 }
          : { createdAt: -1 };

    const totalPackages = await Package.countDocuments(query);

    const packages = await Package.find(query)
      .populate("category", "name slug")
      .sort(sortOption)
      .skip((currentPage - 1) * pageLimit)
      .limit(pageLimit);

    res.status(200).json({
      success: true,
      totalPackages,
      totalPages: Math.ceil(totalPackages / pageLimit),
      currentPage,
      packages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get Manager's Own Packages
export const getMyPackages = async (req, res) => {
  try {
    const packages = await Package.find({
      managerId: String(req.user.id),
    })
      .populate("category", "name slug")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      totalPackages: packages.length,
      packages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get Single Package
export const getPackageById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid package ID",
      });
    }

    const packageData = await Package.findOne({
      _id: id,
      isAvailable: true,
    }).populate("category", "name slug");

    if (!packageData) {
      return res.status(404).json({
        success: false,
        message: "Package not found",
      });
    }

    res.status(200).json({
      success: true,
      package: packageData,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Create Package (Manager and Admin)
export const createPackage = async (req, res) => {
  try {
    const {
      name,
      slug,
      description,
      image,
      category,
      pricePerPerson,
      minGuests,
      maxGuests,
      menuItems,
      businessName,
    } = req.body;

    if (
      !name?.trim() ||
      !slug?.trim() ||
      !description?.trim() ||
      !image?.trim() ||
      !category ||
      pricePerPerson === undefined ||
      minGuests === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required package fields",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(category) ||
      !(await Category.exists({ _id: category, isActive: true }))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or inactive category",
      });
    }

    const parsedPrice = Number(pricePerPerson);
    const parsedMinGuests = Number(minGuests);
    const parsedMaxGuests =
      maxGuests === undefined || maxGuests === ""
        ? undefined
        : Number(maxGuests);

    if (
      !Number.isFinite(parsedPrice) ||
      parsedPrice <= 0 ||
      !Number.isInteger(parsedMinGuests) ||
      parsedMinGuests < 1 ||
      (parsedMaxGuests !== undefined &&
        (!Number.isInteger(parsedMaxGuests) ||
          parsedMaxGuests < parsedMinGuests))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid price or guest count",
      });
    }

    const existingPackage = await Package.findOne({
      slug: slug.trim().toLowerCase(),
    });

    if (existingPackage) {
      return res.status(409).json({
        success: false,
        message: "Package slug already exists",
      });
    }

    const newPackage = await Package.create({
      name: name.trim(),
      slug: slug.trim().toLowerCase(),
      description: description.trim(),
      image: image.trim(),
      category,
      pricePerPerson: parsedPrice,
      minGuests: parsedMinGuests,
      maxGuests: parsedMaxGuests,
      menuItems: Array.isArray(menuItems) ? menuItems : [],
      businessName: businessName?.trim() || "",
      managerId: String(req.user.id),
    });

    res.status(201).json({
      success: true,
      message: "Package created successfully",
      package: newPackage,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Update Package
export const updatePackage = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid package ID",
      });
    }

    const packageData = await Package.findById(id);

    if (!packageData) {
      return res.status(404).json({
        success: false,
        message: "Package not found",
      });
    }

    if (
      req.user.role !== "admin" &&
      String(packageData.managerId) !== String(req.user.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only update your own packages",
      });
    }

    const allowedFields = [
      "name",
      "slug",
      "description",
      "image",
      "category",
      "pricePerPerson",
      "minGuests",
      "maxGuests",
      "menuItems",
      "businessName",
      "isAvailable",
      "isFeatured",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (updates.category) {
      if (
        !mongoose.Types.ObjectId.isValid(updates.category) ||
        !(await Category.exists({
          _id: updates.category,
          isActive: true,
        }))
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid or inactive category",
        });
      }
    }

    if (updates.pricePerPerson !== undefined) {
      updates.pricePerPerson = Number(updates.pricePerPerson);

      if (
        !Number.isFinite(updates.pricePerPerson) ||
        updates.pricePerPerson <= 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid package price",
        });
      }
    }

    if (updates.minGuests !== undefined) {
      updates.minGuests = Number(updates.minGuests);

      if (!Number.isInteger(updates.minGuests) || updates.minGuests < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid minimum guest count",
        });
      }
    }

    if (updates.maxGuests !== undefined) {
      if (updates.maxGuests === "" || updates.maxGuests === null) {
        updates.maxGuests = undefined;
      } else {
        updates.maxGuests = Number(updates.maxGuests);

        if (
          !Number.isInteger(updates.maxGuests) ||
          updates.maxGuests < 1 ||
          updates.maxGuests < (updates.minGuests ?? packageData.minGuests)
        ) {
          return res.status(400).json({
            success: false,
            message: "Invalid maximum guest count",
          });
        }
      }
    }

    if (updates.slug) {
      updates.slug = updates.slug.trim().toLowerCase();

      const duplicateSlug = await Package.findOne({
        slug: updates.slug,
        _id: { $ne: id },
      });

      if (duplicateSlug) {
        return res.status(409).json({
          success: false,
          message: "Package slug already exists",
        });
      }
    }

    Object.assign(packageData, updates);

    await packageData.save();

    res.status(200).json({
      success: true,
      message: "Package updated successfully",
      package: packageData,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Delete Package (Permanent Delete)
export const deletePackage = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid package ID",
      });
    }

    const packageData = await Package.findById(id);

    if (!packageData) {
      return res.status(404).json({
        success: false,
        message: "Package not found",
      });
    }

    if (
      req.user.role !== "admin" &&
      String(packageData.managerId) !== String(req.user.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own packages",
      });
    }

    const existingBooking = await Booking.exists({
      packageId: packageData._id,
    });

    if (existingBooking) {
      return res.status(400).json({
        success: false,
        message:
          "This package cannot be deleted because it has existing booking records.",
      });
    }

    await Package.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: "Package permanently deleted successfully",
    });
  } catch (error) {
    console.error("Delete Package Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete package",
    });
  }
};
