-- CreateEnum
CREATE TYPE "ContactStatus" AS ENUM ('new', 'in_sequence', 'engaged', 'done');

-- CreateEnum
CREATE TYPE "FollowUpStatus" AS ENUM ('pending', 'completed', 'wont_do');

-- CreateEnum
CREATE TYPE "Channel" AS ENUM ('email', 'linkedin');

-- CreateTable
CREATE TABLE "contacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "company_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "email" TEXT,
    "linkedin_url" TEXT,
    "status" "ContactStatus",
    "do_not_contact" BOOLEAN NOT NULL DEFAULT false,
    "location" TEXT,
    "profile_image_url" TEXT,

    CONSTRAINT "contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follow_ups" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "contact_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "step_number" SMALLINT NOT NULL,
    "channel" "Channel" NOT NULL,
    "due_date" DATE NOT NULL,
    "status" "FollowUpStatus" NOT NULL DEFAULT 'pending',
    "draft_subject" TEXT,
    "draft_body" TEXT,

    CONSTRAINT "follow_ups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "interactions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "contact_id" UUID NOT NULL,
    "follow_up_id" UUID,
    "channel" "Channel" NOT NULL,
    "body" TEXT NOT NULL,
    "sent_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "message_id" TEXT,

    CONSTRAINT "interactions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "contacts_email_key" ON "contacts"("email");

-- CreateIndex
CREATE UNIQUE INDEX "contacts_linkedin_url_key" ON "contacts"("linkedin_url");

-- CreateIndex
CREATE INDEX "contacts_company_id_idx" ON "contacts"("company_id");

-- CreateIndex
CREATE INDEX "follow_ups_contact_id_idx" ON "follow_ups"("contact_id");

-- CreateIndex
CREATE INDEX "follow_ups_status_due_date_idx" ON "follow_ups"("status", "due_date");

-- CreateIndex
CREATE UNIQUE INDEX "interactions_follow_up_id_key" ON "interactions"("follow_up_id");

-- CreateIndex
CREATE INDEX "interactions_contact_id_sent_at_idx" ON "interactions"("contact_id", "sent_at");

-- CreateIndex
CREATE UNIQUE INDEX "companies_linkedin_url_key" ON "companies"("linkedin_url");

-- AddForeignKey
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_contact_id_fkey" FOREIGN KEY ("contact_id") REFERENCES "contacts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interactions" ADD CONSTRAINT "interactions_follow_up_id_fkey" FOREIGN KEY ("follow_up_id") REFERENCES "follow_ups"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- One in_sequence contact per company
CREATE UNIQUE INDEX "contacts_one_in_sequence_per_company" ON "contacts"("company_id") WHERE "status" = 'in_sequence';

-- Sequence has five steps
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_step_number_check" CHECK ("step_number" BETWEEN 1 AND 5);
