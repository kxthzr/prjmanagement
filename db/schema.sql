-- Run once (see README: tools/setup_azure_db.py). Safe to re-run.
-- Adds two tables to the same database as your existing SQL_Tables.sql; existing tables are not touched.
CREATE DATABASE IF NOT EXISTS mps_information_tree;
USE mps_information_tree;

-- One row for everything a staff member does: login, logout, search, click, save, unsave, feedback.
CREATE TABLE IF NOT EXISTS event_log (
    event_id     BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_type   VARCHAR(20)  NOT NULL,
    user_name    VARCHAR(100) NOT NULL,
    user_role    VARCHAR(20)  NULL,
    link_id      VARCHAR(120) NULL,
    search_term  VARCHAR(300) NULL,
    scope        VARCHAR(20)  NULL,
    result_count INT          NULL,
    outcome      VARCHAR(20)  NULL,
    flag_reason  VARCHAR(30)  NULL,
    used_ai      BOOLEAN      NOT NULL DEFAULT FALSE,
    via          VARCHAR(20)  NULL,
    rating       TINYINT      NULL,
    comment      TEXT         NULL,
    created_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_event_type
        CHECK (event_type IN ('login','logout','search','click','save','unsave','feedback')),

    INDEX idx_event_type_date (event_type, created_at),
    INDEX idx_event_user_date (user_name, created_at),
    INDEX idx_event_date (created_at)
);
