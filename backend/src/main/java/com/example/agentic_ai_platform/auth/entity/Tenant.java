package com.example.agentic_ai_platform.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "dms_tenants")
public class Tenant {
    @Id
    private UUID id;

    @Column(nullable = false, length = 160)
    private String name;

    @Column(length = 80)
    private String slug;

    @Column(name = "brand_subtitle", length = 160)
    private String brandSubtitle;

    protected Tenant() {}

    public Tenant(UUID id, String name, String slug, String brandSubtitle) {
        this.id = id;
        this.name = name;
        this.slug = slug;
        this.brandSubtitle = brandSubtitle;
    }

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getSlug() { return slug; }
    public String getBrandSubtitle() { return brandSubtitle; }

    public void setName(String name) { this.name = name; }
    public void setSlug(String slug) { this.slug = slug; }
    public void setBrandSubtitle(String brandSubtitle) { this.brandSubtitle = brandSubtitle; }
}
