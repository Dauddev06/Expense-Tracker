import { MigrationInterface, QueryRunner } from "typeorm";

// A repeating expense remembers when its schedule last changed (new
// frequency, or resumed after a pause). Days before it get no occurrences.
export class RecurringScheduleFrom1796500000000 implements MigrationInterface {
    name = 'RecurringScheduleFrom1796500000000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "recurring_expenses" ADD "scheduleFrom" date`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "recurring_expenses" DROP COLUMN "scheduleFrom"`);
    }

}
