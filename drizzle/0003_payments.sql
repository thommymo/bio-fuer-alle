CREATE TABLE "payments" (
	"id" serial PRIMARY KEY NOT NULL,
	"round_id" integer NOT NULL,
	"user_id" uuid NOT NULL,
	"paid_at" timestamp with time zone DEFAULT now() NOT NULL,
	"marked_by" uuid
);
--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "unit_price_rappen" integer;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_marked_by_users_id_fk" FOREIGN KEY ("marked_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payments_round_user" ON "payments" USING btree ("round_id","user_id");--> statement-breakpoint
UPDATE "order_items" SET "unit_price_rappen" = "products"."price_rappen" FROM "products", "rounds" WHERE "order_items"."product_id" = "products"."id" AND "order_items"."round_id" = "rounds"."id" AND "rounds"."status" <> 'open';
