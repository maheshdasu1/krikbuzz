-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('fan', 'admin');
CREATE TYPE "MatchStatus" AS ENUM ('LIVE', 'COMPLETED');

-- CreateTable
CREATE TABLE "User" ("id" TEXT NOT NULL, "email" TEXT NOT NULL, "name" TEXT NOT NULL, "passwordHash" TEXT NOT NULL, "role" "Role" NOT NULL DEFAULT 'fan', "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "User_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Team" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "shortName" TEXT NOT NULL, CONSTRAINT "Team_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Player" ("id" TEXT NOT NULL, "name" TEXT NOT NULL, "teamId" TEXT NOT NULL, CONSTRAINT "Player_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Match" ("id" TEXT NOT NULL, "homeTeamId" TEXT NOT NULL, "awayTeamId" TEXT NOT NULL, "status" "MatchStatus" NOT NULL DEFAULT 'LIVE', "cycle" INTEGER NOT NULL DEFAULT 1, "seq" INTEGER NOT NULL DEFAULT 0, "state" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Match_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Innings" ("id" SERIAL NOT NULL, "matchId" TEXT NOT NULL, "cycle" INTEGER NOT NULL, "number" INTEGER NOT NULL, "state" JSONB NOT NULL, CONSTRAINT "Innings_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Ball" ("id" TEXT NOT NULL, "matchId" TEXT NOT NULL, "cycle" INTEGER NOT NULL, "seq" INTEGER NOT NULL, "inningsId" INTEGER NOT NULL, "overNumber" INTEGER NOT NULL, "deliveryNumber" INTEGER NOT NULL, "legalBalls" INTEGER NOT NULL, "batterId" TEXT NOT NULL, "bowlerId" TEXT NOT NULL, "nonStrikerId" TEXT NOT NULL, "batRuns" INTEGER NOT NULL, "extras" INTEGER NOT NULL, "extraType" TEXT, "totalRuns" INTEGER NOT NULL, "wicket" BOOLEAN NOT NULL DEFAULT false, "wicketType" TEXT, "dismissedPlayerId" TEXT, "legal" BOOLEAN NOT NULL, "commentary" TEXT NOT NULL, "commentarySource" TEXT NOT NULL DEFAULT 'fallback', "snapshot" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Ball_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Prediction" ("id" TEXT NOT NULL, "userId" TEXT NOT NULL, "matchId" TEXT NOT NULL, "innings" INTEGER NOT NULL, "over" INTEGER NOT NULL, "bucket" TEXT NOT NULL, "points" INTEGER NOT NULL DEFAULT 0, "scored" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "Prediction_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ChatMessage" ("id" TEXT NOT NULL, "matchId" TEXT NOT NULL, "userId" TEXT NOT NULL, "text" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id"));
CREATE TABLE "CommentaryJob" ("id" TEXT NOT NULL, "matchId" TEXT NOT NULL, "seq" INTEGER NOT NULL, "status" TEXT NOT NULL DEFAULT 'pending', "attempts" INTEGER NOT NULL DEFAULT 0, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "CommentaryJob_pkey" PRIMARY KEY ("id"));
CREATE TABLE "InningsSummary" ("id" TEXT NOT NULL, "matchId" TEXT NOT NULL, "innings" INTEGER NOT NULL, "highlights" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "InningsSummary_pkey" PRIMARY KEY ("id"));

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE UNIQUE INDEX "Team_shortName_key" ON "Team"("shortName");
CREATE UNIQUE INDEX "Innings_matchId_cycle_number_key" ON "Innings"("matchId", "cycle", "number");
CREATE INDEX "Ball_matchId_seq_idx" ON "Ball"("matchId", "seq");
CREATE INDEX "Ball_matchId_cycle_inningsId_overNumber_idx" ON "Ball"("matchId", "cycle", "inningsId", "overNumber");
CREATE UNIQUE INDEX "Ball_matchId_seq_key" ON "Ball"("matchId", "seq");
CREATE INDEX "Prediction_matchId_innings_over_idx" ON "Prediction"("matchId", "innings", "over");
CREATE UNIQUE INDEX "Prediction_userId_matchId_innings_over_key" ON "Prediction"("userId", "matchId", "innings", "over");
CREATE UNIQUE INDEX "CommentaryJob_matchId_seq_key" ON "CommentaryJob"("matchId", "seq");
CREATE UNIQUE INDEX "InningsSummary_matchId_innings_key" ON "InningsSummary"("matchId", "innings");

-- AddForeignKey
ALTER TABLE "Player" ADD CONSTRAINT "Player_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Innings" ADD CONSTRAINT "Innings_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Ball" ADD CONSTRAINT "Ball_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Ball" ADD CONSTRAINT "Ball_inningsId_fkey" FOREIGN KEY ("inningsId") REFERENCES "Innings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Prediction" ADD CONSTRAINT "Prediction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Prediction" ADD CONSTRAINT "Prediction_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "Match"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
