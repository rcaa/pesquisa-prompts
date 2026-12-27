/// <reference types="cypress" />

import { faker } from "faker";

describe("Authentication Flow", () => {
  const apiUrl = Cypress.env("apiUrl");
  const defaultPassword = Cypress.env("defaultPassword") || "password123";

  beforeEach(() => {
    // Reset the database to a known state before each test
    cy.task("db:seed");
  });

  context("Sign‑Up", () => {
    it("creates a new user and redirects to the home page", () => {
      const firstName = faker.name.firstName();
      const lastName = faker.name.lastName();
      const username = `user_${faker.datatype.uuid().slice(0, 8)}`;
      const password = "TestPass123";

      cy.visit("/signup");

      cy.getBySel("signup-first-name").type(firstName);
      cy.getBySel("signup-last-name").type(lastName);
      cy.getBySel("signup-username").type(username);
      cy.getBySel("signup-password").type(password);
      cy.getBySel("signup-confirmPassword").type(password);

      // Intercept the POST /users request
      cy.server();
      cy.route("POST", "/users").as("createUser");

      cy.getBySel("signup-submit").click();

      cy.wait("@createUser").its("status").should("eq", 201);

      // After successful sign‑up the user should be logged in
      cy.getBySel("sidenav-username")
        .should("be.visible")
        .and("contain", username);
    });

    it("shows validation errors when required fields are missing", () => {
      cy.visit("/signup");

      // Leave all fields empty and submit
      cy.getBySel("signup-submit").click();

      cy.getBySel("signup-first-name")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "First Name is required");

      cy.getBySel("signup-last-name")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "Last Name is required");

      cy.getBySel("signup-username")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "Username is required");

      cy.getBySel("signup-password")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "Enter your password");

      cy.getBySel("signup-confirmPassword")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "Confirm your password");
    });

    it("shows password mismatch error", () => {
      cy.visit("/signup");

      cy.getBySel("signup-password").type("Password1");
      cy.getBySel("signup-confirmPassword").type("Password2");

      cy.getBySel("signup-submit").click();

      cy.getBySel("signup-confirmPassword")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "Password does not match");
    });
  });

  context("Sign‑In", () => {
    const username = "existing_user";
    const password = defaultPassword;

    beforeEach(() => {
      // Ensure the user exists in the seeded database
      cy.task("db:seed");
    });

    it("logs in with valid credentials and shows the user name", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(password);

      // Intercept the POST /login request
      cy.server();
      cy.route("POST", "/login").as("loginUser");

      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("eq", 200);

      cy.getBySel("sidenav-username")
        .should("be.visible")
        .and("contain", username);
    });

    it("shows an error message for invalid credentials", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type("wrongPassword");

      cy.server();
      cy.route("POST", "/login").as("loginUser");

      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("eq", 401);

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password.");
    });

    it("persists session when 'Remember me' is checked", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(password);
      cy.getBySel("signin-remember-me").find("input").check();

      cy.server();
      cy.route("POST", "/login").as("loginUser");

      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("eq", 200);

      // Reload the page to simulate a new browser session
      cy.reload();

      // The user should still be logged in
      cy.getBySel("sidenav-username")
        .should("be.visible")
        .and("contain", username);
    });

    it("does not persist session when 'Remember me' is unchecked", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(password);

      cy.server();
      cy.route("POST", "/login").as("loginUser");

      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("eq", 200);

      cy.reload();

      // The user should be logged out after reload
      cy.getBySel("signin-submit").should("be.visible");
    });
  });

  context("Sign‑Out", () => {
    const username = "existing_user";
    const password = defaultPassword;

    beforeEach(() => {
      cy.task("db:seed");
      cy.login(username, password);
    });

    it("logs out and redirects to the sign‑in page", () => {
      // Intercept the POST /logout request
      cy.server();
      cy.route("POST", "/logout").as("logoutUser");

      cy.logoutByXstate();

      cy.wait("@logoutUser").its("status").should("eq", 200);

      // The sign‑in button should be visible again
      cy.getBySel("signin-submit").should("be.visible");
    });
  });

  context("Form Validation", () => {
    it("disables the submit button when required fields are empty", () => {
      cy.visit("/signin");

      cy.getBySel("signin-submit").should("be.disabled");

      cy.getBySel("signin-username").type("user");
      cy.getBySel("signin-submit").should("be.disabled");

      cy.getBySel("signin-password").type("pass");
      cy.getBySel("signin-submit").should("not.be.disabled");
    });
  });
});
