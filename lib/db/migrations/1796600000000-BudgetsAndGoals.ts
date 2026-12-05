import { MigrationInterface, QueryRunner } from "typeorm";

// Budgets & insights: a monthly limit per spending category, and savings goals.
export class BudgetsAndGoals1796600000000 implements MigrationInterface {
    name = 'BudgetsAndGoals1796600000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "budgets" ("userId" uuid NOT NULL, "category" character varying(30) NOT NULL, "amount" numeric(12,2) NOT NULL, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2173a8e8a96c5c3a2e8e259f182" PRIMARY KEY ("userId", "category"))`);
        await queryRunner.query(`ALTER TABLE "budgets" ADD CONSTRAINT "FK_27e688ddf1ff3893b43065899f9" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`CREATE TABLE "savings_goals" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "name" character varying(60) NOT NULL, "target" numeric(12,2) NOT NULL, "account" character varying(20) NOT NULL DEFAULT 'savings', "targetDate" date, "userId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_4f1e133521cfbf2b4252bd8f09d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_016b69b77386ed555edf7c6662" ON "savings_goals" ("userId")`);
        await queryRunner.query(`ALTER TABLE "savings_goals" ADD CONSTRAINT "FK_016b69b77386ed555edf7c66620" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "savings_goals"`);
        await queryRunner.query(`DROP TABLE "budgets"`);
    }

}
