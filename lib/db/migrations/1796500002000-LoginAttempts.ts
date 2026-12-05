import { MigrationInterface, QueryRunner } from "typeorm";

// Failed logins per email (login rate limiting)
export class LoginAttempts1796500002000 implements MigrationInterface {
    name = 'LoginAttempts1796500002000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "login_attempts" ("key" character varying(320) NOT NULL, "failures" integer NOT NULL DEFAULT 0, "windowStart" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_f90e70c50d5744e4d9f41dd397c" PRIMARY KEY ("key"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "login_attempts"`);
    }

}
