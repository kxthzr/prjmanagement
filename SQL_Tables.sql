CREATE DATABASE IF NOT EXISTS mps_information_tree;
USE mps_information_tree;

CREATE TABLE staff_users (
    user_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sso_subject VARCHAR(255) NOT NULL UNIQUE,
    role VARCHAR(30) NOT NULL DEFAULT 'staff',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_staff_role
        CHECK (role IN ('staff', 'admin', 'reviewer'))
);

CREATE TABLE source_sites (
    site_id INT AUTO_INCREMENT PRIMARY KEY,
    site_name VARCHAR(200) NOT NULL,
    site_type VARCHAR(30) NOT NULL,
    base_url VARCHAR(1000) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_site_type
        CHECK (site_type IN ('district', 'school')),

    UNIQUE KEY uq_site_url (base_url(255))
);

CREATE TABLE resources (
    resource_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    site_id INT NOT NULL,
    title VARCHAR(300) NOT NULL,
    resource_type VARCHAR(40) NOT NULL,
    resource_url VARCHAR(1500) NOT NULL,
    approval_status VARCHAR(20) NOT NULL DEFAULT 'pending',
    last_verified_at DATETIME NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_resource_site
        FOREIGN KEY (site_id)
        REFERENCES source_sites(site_id),

    CONSTRAINT chk_resource_type
        CHECK (
            resource_type IN (
                'pdf', 'document', 'spreadsheet',
                'form', 'webpage', 'other'
            )
        ),

    CONSTRAINT chk_resource_approval
        CHECK (
            approval_status IN (
                'pending', 'approved', 'rejected'
            )
        ),

    INDEX idx_resource_status (approval_status, is_active),
    INDEX idx_resource_site (site_id)
);

CREATE TABLE tree_nodes (
    node_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    parent_node_id BIGINT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,
    node_type VARCHAR(30) NOT NULL,
    display_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_node_parent
        FOREIGN KEY (parent_node_id)
        REFERENCES tree_nodes(node_id)
        ON DELETE RESTRICT,

    CONSTRAINT chk_node_type
        CHECK (
            node_type IN (
                'category', 'question', 'resource_group'
            )
        ),

    INDEX idx_tree_parent_order
        (parent_node_id, display_order)
);

CREATE TABLE node_resources (
    node_id BIGINT NOT NULL,
    resource_id BIGINT NOT NULL,
    display_order INT NOT NULL DEFAULT 0,

    PRIMARY KEY (node_id, resource_id),

    CONSTRAINT fk_nr_node
        FOREIGN KEY (node_id)
        REFERENCES tree_nodes(node_id)
        ON DELETE CASCADE,

    CONSTRAINT fk_nr_resource
        FOREIGN KEY (resource_id)
        REFERENCES resources(resource_id)
        ON DELETE CASCADE
);

CREATE TABLE activity_logs (
    activity_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    node_id BIGINT NULL,
    resource_id BIGINT NULL,
    action_type VARCHAR(30) NOT NULL,
    outcome VARCHAR(30) NOT NULL,
    language_code VARCHAR(10) NOT NULL DEFAULT 'en',
    search_term VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_activity_user
        FOREIGN KEY (user_id)
        REFERENCES staff_users(user_id),

    CONSTRAINT fk_activity_node
        FOREIGN KEY (node_id)
        REFERENCES tree_nodes(node_id)
        ON DELETE SET NULL,

    CONSTRAINT fk_activity_resource
        FOREIGN KEY (resource_id)
        REFERENCES resources(resource_id)
        ON DELETE SET NULL,

    CONSTRAINT chk_activity_action
        CHECK (
            action_type IN (
                'navigate', 'search', 'view', 'download', 'redirect'
            )
        ),

    CONSTRAINT chk_activity_outcome
        CHECK (
            outcome IN (
                'success', 'no_result', 'blocked', 'error'
            )
        ),

    INDEX idx_activity_user_date (user_id, created_at),
    INDEX idx_activity_action_date (action_type, created_at)
);

CREATE TABLE issue_flags (
    flag_id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT NOT NULL,
    node_id BIGINT NULL,
    resource_id BIGINT NULL,
    issue_type VARCHAR(40) NOT NULL,
    details TEXT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at DATETIME NULL,

    CONSTRAINT fk_flag_user
        FOREIGN KEY (user_id)
        REFERENCES staff_users(user_id),

    CONSTRAINT fk_flag_node
        FOREIGN KEY (node_id)
        REFERENCES tree_nodes(node_id)
        ON DELETE SET NULL,

    CONSTRAINT fk_flag_resource
        FOREIGN KEY (resource_id)
        REFERENCES resources(resource_id)
        ON DELETE SET NULL,

    CONSTRAINT chk_flag_type
        CHECK (
            issue_type IN (
                'broken_link', 'outdated',
                'incorrect', 'inappropriate',
                'access_issue', 'other'
            )
        ),

    CONSTRAINT chk_flag_status
        CHECK (
            status IN (
                'open', 'reviewing', 'resolved', 'dismissed'
            )
        ),

    INDEX idx_flags_status (status, created_at)
);

CREATE TABLE node_translations (
    node_id BIGINT NOT NULL,
    language_code VARCHAR(10) NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT NULL,

    PRIMARY KEY (node_id, language_code),

    FOREIGN KEY (node_id)
        REFERENCES tree_nodes(node_id)
        ON DELETE CASCADE
);