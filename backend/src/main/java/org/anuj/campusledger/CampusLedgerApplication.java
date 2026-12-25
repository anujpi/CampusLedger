package org.anuj.campusledger;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationEnvironmentPreparedEvent;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.context.ApplicationListener;

import java.util.TimeZone;

@SpringBootApplication
@ConfigurationPropertiesScan
public class CampusLedgerApplication {

    public static void main(String[] args) {
        SpringApplication app = new SpringApplication(CampusLedgerApplication.class);
        // The JDBC driver sends the JVM zone and PostgreSQL rejects legacy names such as Asia/Calcutta,
        // so pin the zone from app.timezone before any connection is opened.
        app.addListeners((ApplicationListener<ApplicationEnvironmentPreparedEvent>) event ->
                TimeZone.setDefault(TimeZone.getTimeZone(event.getEnvironment().getProperty("app.timezone", "Asia/Kolkata"))));
        app.run(args);
    }

}
