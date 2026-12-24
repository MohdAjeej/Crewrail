package com.example.agentic_ai_platform;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.example.agentic_ai_platform.marketing.entity.MarketingBlogPost;
import com.example.agentic_ai_platform.marketing.service.BlogImageService;
import com.example.agentic_ai_platform.marketing.service.TenantMailService;
import com.example.agentic_ai_platform.marketing.serviceimpl.GroqContentGenerator;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

class BlogImageServiceTests {

    @Test
    void customUploadAndWrittenContentImageDerivationUpdateVersionedCoverUrls() throws Exception {
        TenantMailService mailService = mock(TenantMailService.class);
        GroqContentGenerator groq = mock(GroqContentGenerator.class);
        ObjectMapper mapper = new ObjectMapper();

        when(mailService.resolveGeminiApiKey(any())).thenReturn("");
        when(groq.generateStructuredJson(anyString(), contains("Robotics & VR Headsets")))
                .thenReturn(mapper.readTree("{\"prompt\":\"Students in a bright modern Toronto K-12 lab wearing VR headsets exploring 3D molecules, natural lighting, zero text\"}"));

        BlogImageService svc = new BlogImageService(mailService, groq, mapper, "http://localhost:9095");
        UUID tenantId = UUID.randomUUID();
        MarketingBlogPost post = new MarketingBlogPost(
                UUID.randomUUID(),
                tenantId,
                "Interactive Science Classrooms",
                "interactive-science-classrooms",
                "<h2>Hands-On Labs</h2><p>Students build Robotics &amp; VR Headsets experiments in class.</p>"
        );
        post.setMetaDescription("How K-12 schools adopt virtual labs.");
        post.setTags("K12,VR,STEM");

        byte[] customBytes = "custom-png-binary".getBytes(StandardCharsets.UTF_8);
        svc.attachCustomCover(post, customBytes, "image/png", "My uploaded photo");
        assertArrayEquals(customBytes, post.getCoverImageData());
        assertEquals("image/png", post.getCoverImageMime());
        assertTrue(post.getCoverImageUrl().contains("/api/public/blogs/interactive-science-classrooms/cover?v="));
        assertTrue(post.getHtmlContent().contains(post.getCoverImageUrl()));
        String firstUrl = post.getCoverImageUrl();

        Thread.sleep(5);
        svc.generateAndAttachCover(post, tenantId, null);
        verify(groq).generateStructuredJson(anyString(), contains("Robotics & VR Headsets"));
        assertTrue(post.getCoverImagePrompt().contains("VR headsets"));
        assertNotEquals(firstUrl, post.getCoverImageUrl());
        assertTrue(post.getHtmlContent().contains(post.getCoverImageUrl()));
    }

    private static UUID any() {
        return org.mockito.ArgumentMatchers.any();
    }
}
