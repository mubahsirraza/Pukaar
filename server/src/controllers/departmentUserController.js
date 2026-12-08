
const bcrypt = require("bcryptjs");
const { prisma } = require("../config/db");

const safeDepartmentUser = (user) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  phone: user.phone,
  role: user.role,
  isActive: user.isActive,
  departmentId: user.departmentId,
  department: user.department
    ? {
        id: user.department.id,
        name: user.department.name,
        isActive: user.department.isActive,
      }
    : null,
  createdAt: user.createdAt,
});

const departmentUserInclude = {
  department: {
    select: {
      id: true,
      name: true,
      isActive: true,
    },
  },
};

// Create a department staff account
const createDepartmentUser = async (req, res) => {
  try {
    const { name, email, password, phone, departmentId } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof departmentId !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email, password, and department are required.",
      });
    }

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedName || normalizedName.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Name must be between 1 and 100 characters.",
      });
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Password must be between 8 and 128 characters.",
      });
    }

    if (
      phone !== undefined &&
      phone !== null &&
      typeof phone !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid phone number.",
      });
    }

    const normalizedPhone =
      typeof phone === "string" && phone.trim()
        ? phone.trim()
        : null;

    const department = await prisma.department.findUnique({
      where: { id: departmentId },
      select: { id: true, name: true, isActive: true },
    });

    if (!department || !department.isActive) {
      return res.status(400).json({
        success: false,
        message: "The selected department does not exist or is inactive.",
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: normalizedName,
          email: normalizedEmail,
          passwordHash,
          phone: normalizedPhone,
          role: "DEPARTMENT",
          departmentId: department.id,
        },
        include: departmentUserInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: "USER_UPDATED",
          entityType: "User",
          entityId: user.id,
          details: {
            operation: "DEPARTMENT_USER_CREATED",
            name: user.name,
            email: user.email,
            departmentId: department.id,
            departmentName: department.name,
            role: "DEPARTMENT",
          },
        },
      });

      return user;
    });

    return res.status(201).json({
      success: true,
      message: "Department staff account created successfully.",
      user: safeDepartmentUser(result),
    });
  } catch (error) {
    console.error("Create department user error:", error.message);

    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        success: false,
        message: "The selected department is invalid.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create department staff account.",
    });
  }
};

// List department staff accounts
const getDepartmentUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: { role: "DEPARTMENT" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        departmentId: true,
        createdAt: true,
        department: {
          select: {
            id: true,
            name: true,
            isActive: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return res.status(200).json({
      success: true,
      count: users.length,
      users: users.map(safeDepartmentUser),
    });
  } catch (error) {
    console.error("Get department users error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve department staff accounts.",
    });
  }
};

// Edit department staff details and department assignment
const updateDepartmentUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, phone, departmentId } = req.body;

    const existingUser = await prisma.user.findUnique({
      where: { id },
      include: departmentUserInclude,
    });

    if (!existingUser || existingUser.role !== "DEPARTMENT") {
      return res.status(404).json({
        success: false,
        message: "Department staff account not found.",
      });
    }

    const data = {};

    if (name !== undefined) {
      if (
        typeof name !== "string" ||
        !name.trim() ||
        name.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: "Name must be between 1 and 100 characters.",
        });
      }

      data.name = name.trim();
    }

    if (email !== undefined) {
      if (typeof email !== "string") {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address.",
        });
      }

      const normalizedEmail = email.trim().toLowerCase();
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address.",
        });
      }

      const emailOwner = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });

      if (emailOwner && emailOwner.id !== id) {
        return res.status(409).json({
          success: false,
          message: "This email address is already being used.",
        });
      }

      data.email = normalizedEmail;
    }

    if (phone !== undefined) {
      if (phone !== null && typeof phone !== "string") {
        return res.status(400).json({
          success: false,
          message: "Invalid phone number.",
        });
      }

      data.phone =
        typeof phone === "string" && phone.trim()
          ? phone.trim()
          : null;
    }

    if (departmentId !== undefined) {
      if (typeof departmentId !== "string" || !departmentId.trim()) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid department.",
        });
      }

      const department = await prisma.department.findUnique({
        where: { id: departmentId },
        select: { id: true, name: true, isActive: true },
      });

      if (!department || !department.isActive) {
        return res.status(400).json({
          success: false,
          message: "The selected department does not exist or is inactive.",
        });
      }

      data.departmentId = department.id;
    }

    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one field to update.",
      });
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data,
        include: departmentUserInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: "USER_UPDATED",
          entityType: "User",
          entityId: user.id,
          details: {
            operation: "DEPARTMENT_USER_UPDATED",
            previousEmail: existingUser.email,
            updatedEmail: user.email,
            previousDepartmentId: existingUser.departmentId,
            updatedDepartmentId: user.departmentId,
            changedFields: Object.keys(data),
          },
        },
      });

      return user;
    });

    return res.status(200).json({
      success: true,
      message: "Department staff account updated successfully.",
      user: safeDepartmentUser(updatedUser),
    });
  } catch (error) {
    console.error("Update department user error:", error.message);

    if (error.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "This email address is already being used.",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        success: false,
        message: "The selected department is invalid.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update department staff account.",
    });
  }
};

// Reset department staff password
const resetDepartmentUserPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (
      typeof newPassword !== "string" ||
      newPassword.length < 8 ||
      newPassword.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "New password must be between 8 and 128 characters.",
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!existingUser || existingUser.role !== "DEPARTMENT") {
      return res.status(404).json({
        success: false,
        message: "Department staff account not found.",
      });
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { passwordHash },
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: "USER_UPDATED",
          entityType: "User",
          entityId: id,
          details: {
            operation: "DEPARTMENT_USER_PASSWORD_RESET",
            email: existingUser.email,
          },
        },
      });
    });

    return res.status(200).json({
      success: true,
      message: "Department staff password reset successfully.",
      user: {
        id: existingUser.id,
        name: existingUser.name,
        email: existingUser.email,
      },
    });
  } catch (error) {
    console.error("Reset department user password error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to reset department staff password.",
    });
  }
};

// Activate or deactivate a department staff account
const updateDepartmentUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    if (typeof isActive !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "isActive must be true or false.",
      });
    }

    const existingUser = await prisma.user.findUnique({
      where: { id },
      include: departmentUserInclude,
    });

    if (!existingUser || existingUser.role !== "DEPARTMENT") {
      return res.status(404).json({
        success: false,
        message: "Department staff account not found.",
      });
    }

    if (
      isActive &&
      (!existingUser.department || !existingUser.department.isActive)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "This account cannot be activated because its department is inactive.",
      });
    }

    const updatedUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: { isActive },
        include: departmentUserInclude,
      });

      await tx.auditLog.create({
        data: {
          actorId: req.user.id,
          action: "USER_UPDATED",
          entityType: "User",
          entityId: user.id,
          details: {
            operation: isActive
              ? "DEPARTMENT_USER_ACTIVATED"
              : "DEPARTMENT_USER_DEACTIVATED",
            email: user.email,
            departmentId: user.departmentId,
            isActive,
          },
        },
      });

      return user;
    });

    return res.status(200).json({
      success: true,
      message: isActive
        ? "Department staff account activated successfully."
        : "Department staff account deactivated successfully.",
      user: safeDepartmentUser(updatedUser),
    });
  } catch (error) {
    console.error("Update department user status error:", error.message);

    if (error.code === "P2025") {
      return res.status(404).json({
        success: false,
        message: "Department staff account not found.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update department staff account.",
    });
  }
};

module.exports = {
  createDepartmentUser,
  getDepartmentUsers,
  updateDepartmentUser,
  resetDepartmentUserPassword,
  updateDepartmentUserStatus,
};
