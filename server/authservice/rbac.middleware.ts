import { Request, Response, NextFunction } from "express";
import { Role } from "@prisma/client";
import { AppError } from "../AppError";

export const authorize = (...allowedRoles: Role[]) => (
    req: Request,
    res: Response,
    next: NextFunction
) => {
    const { user } = req;
    if (!allowedRoles.includes(user.role)) {
        throw new AppError (
            "Forbidden",
            403
        );
    }

    next();
};
