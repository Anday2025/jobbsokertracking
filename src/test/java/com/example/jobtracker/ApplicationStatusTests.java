package com.example.jobtracker;

import com.example.jobtracker.model.*;
import com.example.jobtracker.repository.*;
import com.example.jobtracker.security.JwtService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Transactional;
import jakarta.persistence.EntityManager;
import jakarta.servlet.http.Cookie;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ApplicationStatusTests {
    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired JobApplicationRepository apps;
    @Autowired JwtService jwt;
    @Autowired EntityManager em;

    private User user(String email) {
        User user = new User(email, "test-password-hash");
        user.setEnabled(true);
        return users.saveAndFlush(user);
    }

    private JobApplication application(User user, Status status) {
        JobApplication app = new JobApplication();
        app.setUser(user);
        app.setCompany("Test company");
        app.setRole("Developer");
        app.setStatus(status);
        return apps.saveAndFlush(app);
    }

    @Test
    void allStatusesRoundTripThroughApiAndDatabase() throws Exception {
        User owner = user("owner@example.test");
        JobApplication app = application(owner, Status.INTERVJU);
        String token = jwt.generateToken(owner.getEmail());
        for (Status status : Status.values()) {
            mvc.perform(put("/api/apps/{id}/status", app.getId()).servletPath("/api/apps/" + app.getId() + "/status")
                    .cookie(new Cookie("SESSION", token))
                    .contentType(MediaType.APPLICATION_JSON)
                    .content("{\"status\":\"" + status.name() + "\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value(status.name()));
            em.flush();
            assertThat(em.createNativeQuery("select status from job_application where id = :id")
                    .setParameter("id", app.getId()).getSingleResult()).isEqualTo(status.name());
            em.clear();
            assertThat(apps.findById(app.getId()).orElseThrow().getStatus()).isEqualTo(status);
            mvc.perform(get("/api/apps").servletPath("/api/apps").cookie(new Cookie("SESSION", token)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].status").value(status.name()));
        }
    }

    @Test
    void invalidStatusesAreRejectedWithoutChangingApplication() throws Exception {
        User owner = user("owner@example.test");
        JobApplication app = application(owner, Status.INTERVJU);
        for (String body : new String[]{"{}", "{\"status\":null}", "{\"status\":\"UNKNOWN\"}"}) {
            mvc.perform(put("/api/apps/{id}/status", app.getId()).servletPath("/api/apps/" + app.getId() + "/status")
                    .cookie(new Cookie("SESSION", jwt.generateToken(owner.getEmail())))
                    .contentType(MediaType.APPLICATION_JSON).content(body))
                    .andExpect(status().isBadRequest());
        }
        assertThat(apps.findById(app.getId()).orElseThrow().getStatus()).isEqualTo(Status.INTERVJU);
    }

    @Test
    void statusUpdateRequiresAuthenticationAndOwnership() throws Exception {
        User owner = user("owner@example.test");
        User other = user("other@example.test");
        JobApplication app = application(owner, Status.INTERVJU);
        String body = "{\"status\":\"INTERVJU_AVSLATT\"}";
        mvc.perform(put("/api/apps/{id}/status", app.getId()).servletPath("/api/apps/" + app.getId() + "/status")
                .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        mvc.perform(put("/api/apps/{id}/status", app.getId()).servletPath("/api/apps/" + app.getId() + "/status")
                .cookie(new Cookie("SESSION", jwt.generateToken(other.getEmail())))
                .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/apps").servletPath("/api/apps").cookie(new Cookie("SESSION", jwt.generateToken(other.getEmail()))))
                .andExpect(jsonPath("$.length()").value(0));
        assertThat(apps.findById(app.getId()).orElseThrow().getStatus()).isEqualTo(Status.INTERVJU);
    }
}
