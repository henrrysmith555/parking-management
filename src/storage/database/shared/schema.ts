import { pgTable, serial, timestamp, varchar, integer, boolean, numeric, index, text } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"
import { createSchemaFactory } from "drizzle-zod"
import { z } from "zod"

// 系统健康检查表（必须保留）
export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

// 用户表
export const users = pgTable(
	"users",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		username: varchar("username", { length: 50 }).notNull().unique(),
		password: varchar("password", { length: 255 }).notNull(),
		name: varchar("name", { length: 100 }).notNull(),
		role: varchar("role", { length: 20 }).notNull().default('user'), // admin, user
		phone: varchar("phone", { length: 20 }),
		email: varchar("email", { length: 100 }),
		balance: numeric("balance", { precision: 10, scale: 2 }).default('0.00').notNull(), // 账户余额
		plateNumber: varchar("plate_number", { length: 20 }), // 用户绑定的车牌号
		isActive: boolean("is_active").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true }),
	},
	(table) => [
		index("users_username_idx").on(table.username),
		index("users_role_idx").on(table.role),
		index("users_plate_idx").on(table.plateNumber),
	]
);

// 充值记录表
export const rechargeRecords = pgTable(
	"recharge_records",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
		amount: numeric("amount", { precision: 10, scale: 2 }).notNull(), // 充值金额
		paymentMethod: varchar("payment_method", { length: 20 }).notNull(), // alipay, wechat, card
		status: varchar("status", { length: 20 }).notNull().default('completed'), // pending, completed, failed
		balanceAfter: numeric("balance_after", { precision: 10, scale: 2 }).notNull(), // 充值后余额
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("recharge_records_user_idx").on(table.userId),
		index("recharge_records_time_idx").on(table.createdAt),
	]
);

// 缴费记录表
export const paymentRecords = pgTable(
	"payment_records",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
		recordId: varchar("record_id", { length: 36 }).references(() => vehicleRecords.id), // 关联停车记录
		plateNumber: varchar("plate_number", { length: 20 }).notNull(),
		amount: numeric("amount", { precision: 10, scale: 2 }).notNull(), // 缴费金额
		paymentMethod: varchar("payment_method", { length: 20 }).notNull(), // balance, alipay, wechat
		status: varchar("status", { length: 20 }).notNull().default('completed'), // pending, completed, failed
		description: text("description"),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("payment_records_user_idx").on(table.userId),
		index("payment_records_time_idx").on(table.createdAt),
	]
);

// 停车场表
export const parkingLots = pgTable(
	"parking_lots",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		name: varchar("name", { length: 100 }).notNull(),
		location: varchar("location", { length: 255 }).notNull(),
		totalSpots: integer("total_spots").notNull().default(0),
		availableSpots: integer("available_spots").notNull().default(0),
		description: text("description"),
		isActive: boolean("is_active").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true }),
	},
	(table) => [
		index("parking_lots_name_idx").on(table.name),
	]
);

// 车位表
export const parkingSpots = pgTable(
	"parking_spots",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		lotId: varchar("lot_id", { length: 36 }).notNull().references(() => parkingLots.id),
		spotNumber: varchar("spot_number", { length: 20 }).notNull(), // 车位编号，如 A-001
		floor: varchar("floor", { length: 10 }).notNull().default('1'), // 楼层
		zone: varchar("zone", { length: 10 }).notNull().default('A'), // 区域
		type: varchar("type", { length: 20 }).notNull().default('regular'), // regular, charging, disabled
		status: varchar("status", { length: 20 }).notNull().default('available'), // available, occupied, reserved, maintenance
		vehicleId: varchar("vehicle_id", { length: 36 }), // 当前占用车辆ID
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true }),
	},
	(table) => [
		index("parking_spots_lot_idx").on(table.lotId),
		index("parking_spots_status_idx").on(table.status),
		index("parking_spots_number_idx").on(table.spotNumber),
	]
);

// 车辆进出记录表
export const vehicleRecords = pgTable(
	"vehicle_records",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		userId: varchar("user_id", { length: 36 }).references(() => users.id), // 关联用户
		plateNumber: varchar("plate_number", { length: 20 }).notNull(), // 车牌号
		spotId: varchar("spot_id", { length: 36 }).notNull().references(() => parkingSpots.id),
		lotId: varchar("lot_id", { length: 36 }).notNull().references(() => parkingLots.id),
		vehicleType: varchar("vehicle_type", { length: 20 }).notNull().default('sedan'), // sedan, suv, truck
		entryTime: timestamp("entry_time", { withTimezone: true }).defaultNow().notNull(),
		exitTime: timestamp("exit_time", { withTimezone: true }),
		duration: integer("duration"), // 停车时长（分钟）
		fee: numeric("fee", { precision: 10, scale: 2 }).default('0.00'), // 停车费用
		status: varchar("status", { length: 20 }).notNull().default('parked'), // parked, completed, overdue
		driverName: varchar("driver_name", { length: 100 }),
		driverPhone: varchar("driver_phone", { length: 20 }),
		videoUrl: varchar("video_url", { length: 500 }), // 入场视频URL
		notes: text("notes"),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	},
	(table) => [
		index("vehicle_records_user_idx").on(table.userId),
		index("vehicle_records_plate_idx").on(table.plateNumber),
		index("vehicle_records_spot_idx").on(table.spotId),
		index("vehicle_records_status_idx").on(table.status),
		index("vehicle_records_entry_time_idx").on(table.entryTime),
	]
);

// 预约表
export const reservations = pgTable(
	"reservations",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		plateNumber: varchar("plate_number", { length: 20 }).notNull(),
		lotId: varchar("lot_id", { length: 36 }).notNull().references(() => parkingLots.id),
		spotId: varchar("spot_id", { length: 36 }).references(() => parkingSpots.id),
		userId: varchar("user_id", { length: 36 }).notNull().references(() => users.id),
		reservationTime: timestamp("reservation_time", { withTimezone: true }).notNull(), // 预约时间
		startTime: timestamp("start_time", { withTimezone: true }).notNull(), // 预计到达时间
		endTime: timestamp("end_time", { withTimezone: true }), // 预计离开时间
		status: varchar("status", { length: 20 }).notNull().default('pending'), // pending, confirmed, completed, cancelled
		driverName: varchar("driver_name", { length: 100 }),
		driverPhone: varchar("driver_phone", { length: 20 }),
		notes: text("notes"),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true }),
	},
	(table) => [
		index("reservations_user_idx").on(table.userId),
		index("reservations_lot_idx").on(table.lotId),
		index("reservations_status_idx").on(table.status),
		index("reservations_time_idx").on(table.reservationTime),
	]
);

// 收费规则表
export const feeRules = pgTable(
	"fee_rules",
	{
		id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
		lotId: varchar("lot_id", { length: 36 }).notNull().references(() => parkingLots.id),
		name: varchar("name", { length: 100 }).notNull(),
		firstHourRate: numeric("first_hour_rate", { precision: 10, scale: 2 }).notNull().default('5.00'), // 首小时费用
		additionalRate: numeric("additional_rate", { precision: 10, scale: 2 }).notNull().default('3.00'), // 后续每小时费用
		maxDailyRate: numeric("max_daily_rate", { precision: 10, scale: 2 }).notNull().default('50.00'), // 每日封顶费用
		freeMinutes: integer("free_minutes").default(15), // 免费时长（分钟）
		description: text("description"),
		isActive: boolean("is_active").default(true).notNull(),
		createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp("updated_at", { withTimezone: true }),
	},
	(table) => [
		index("fee_rules_lot_idx").on(table.lotId),
	]
);

// Zod schemas for validation
const { createInsertSchema, createUpdateSchema } = createSchemaFactory({
	coerce: { date: true },
});

// User schemas
export const insertUserSchema = createInsertSchema(users).pick({
	username: true,
	password: true,
	name: true,
	role: true,
	phone: true,
	email: true,
	plateNumber: true,
});

export const updateUserSchema = createUpdateSchema(users).pick({
	name: true,
	phone: true,
	email: true,
	plateNumber: true,
});

// Parking Lot schemas
export const insertParkingLotSchema = createInsertSchema(parkingLots).pick({
	name: true,
	location: true,
	totalSpots: true,
	description: true,
});

export const updateParkingLotSchema = createUpdateSchema(parkingLots).pick({
	name: true,
	location: true,
	totalSpots: true,
	description: true,
	isActive: true,
});

// Parking Spot schemas
export const insertParkingSpotSchema = createInsertSchema(parkingSpots).pick({
	lotId: true,
	spotNumber: true,
	floor: true,
	zone: true,
	type: true,
});

export const updateParkingSpotSchema = createUpdateSchema(parkingSpots).pick({
	spotNumber: true,
	floor: true,
	zone: true,
	type: true,
	status: true,
});

// Vehicle Record schemas
export const insertVehicleRecordSchema = createInsertSchema(vehicleRecords).pick({
	userId: true,
	plateNumber: true,
	spotId: true,
	lotId: true,
	vehicleType: true,
	driverName: true,
	driverPhone: true,
	notes: true,
});

// Reservation schemas
export const insertReservationSchema = createInsertSchema(reservations).pick({
	plateNumber: true,
	lotId: true,
	spotId: true,
	userId: true,
	startTime: true,
	endTime: true,
	driverName: true,
	driverPhone: true,
	notes: true,
});

export const updateReservationSchema = createUpdateSchema(reservations).pick({
	spotId: true,
	status: true,
	endTime: true,
	notes: true,
});

// Recharge Record schema
export const insertRechargeSchema = createInsertSchema(rechargeRecords).pick({
	userId: true,
	amount: true,
	paymentMethod: true,
});

// TypeScript types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type UpdateUser = z.infer<typeof updateUserSchema>;

export type ParkingLot = typeof parkingLots.$inferSelect;
export type InsertParkingLot = z.infer<typeof insertParkingLotSchema>;

export type ParkingSpot = typeof parkingSpots.$inferSelect;
export type InsertParkingSpot = z.infer<typeof insertParkingSpotSchema>;

export type VehicleRecord = typeof vehicleRecords.$inferSelect;
export type InsertVehicleRecord = z.infer<typeof insertVehicleRecordSchema>;

export type Reservation = typeof reservations.$inferSelect;
export type InsertReservation = z.infer<typeof insertReservationSchema>;

export type RechargeRecord = typeof rechargeRecords.$inferSelect;
export type PaymentRecord = typeof paymentRecords.$inferSelect;
export type FeeRule = typeof feeRules.$inferSelect;
