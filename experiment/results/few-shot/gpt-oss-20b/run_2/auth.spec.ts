/// <reference types="cypress" />

import { faker } from "faker";

describe("Authentication Flow", () => {
  const apiUrl = Cypress.env("apiUrl");
  const defaultPassword = Cypress.env("defaultPassword") || "password123";

  beforeEach(() => {
    // Reset the database to a known state before each test
    cy.task("db:seed");
  });

  context("Sign Up", () => {
    it("allows a new user to register and redirects to dashboard", () => {
      const firstName = faker.name.firstName();
      const lastName = faker.name.lastName();
      const username = `user_${faker.datatype.uuid().slice(0, 8)}`;

      cy.visit("/signup");

      cy.getBySel("signup-first-name").type(firstName);
      cy.getBySel("signup-last-name").type(lastName);
      cy.getBySel("signup-username").type(username);
      cy.getBySel("signup-password").type(defaultPassword);
      cy.getBySel("signup-confirmPassword").type(defaultPassword);

      cy.getBySel("signup-submit").should("not.be.disabled").click();

      // The sign‑up request is handled by the backend; we can verify the redirect
      cy.url().should("eq", `${Cypress.config("baseUrl")}/`);
      cy.getBySel("sidenav-username").should("contain", username);
    });

    it("shows validation errors when required fields are missing", () => {
      cy.visit("/signup");

      cy.getBySel("signup-submit").should("be.disabled");

      cy.getBySel("signup-first-name").clear().blur();
      cy.getBySel("signup-last-name").clear().blur();
      cy.getBySel("signup-username").clear().blur();
      cy.getBySel("signup-password").clear().blur();
      cy.getBySel("signup-confirmPassword").clear().blur();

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

    it("prevents sign‑up with an already taken username", () => {
      const username = "existing_user";

      // Seed a user with this username
      cy.request("POST", `${apiUrl}/users`, {
        firstName: "Existing",
        lastName: "User",
        username,
        password: defaultPassword,
      });

      cy.visit("/signup");

      cy.getBySel("signup-username").type(username);
      cy.getBySel("signup-first-name").type("New");
      cy.getBySel("signup-last-name").type("User");
      cy.getBySel("signup-password").type(defaultPassword);
      cy.getBySel("signup-confirmPassword").type(defaultPassword);

      cy.getBySel("signup-submit").click();

      cy.getBySel("signup-error")
        .should("be.visible")
        .and("contain", "Username already exists");
    });
  });

  context("Sign In", () => {
    const username = "test_user";

    beforeEach(() => {
      // Create a user that can sign in
      cy.request("POST", `${apiUrl}/users`, {
        firstName: "Test",
        lastName: "User",
        username,
        password: defaultPassword,
      });
    });

    it("allows a registered user to sign in and see the dashboard", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(defaultPassword);
      cy.getBySel("signin-submit").click();

      cy.url().should("eq", `${Cypress.config("baseUrl")}/`);
      cy.getBySel("sidenav-username").should("contain", username);
    });

    it("shows an error message for invalid credentials", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type("wrongpassword");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password");
    });

    it("persists session when 'Remember me' is checked", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(defaultPassword);
      cy.getBySel("signin-remember-me").find("input").check();
      cy.getBySel("signin-submit").click();

      // Reload the page to simulate a new browser session
      cy.reload();

      // The user should still be authenticated
      cy.url().should("eq", `${Cypress.config("baseUrl")}/`);
      cy.getBySel("sidenav-username").should("contain", username);
    });

    it("clears session when 'Remember me' is not checked", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(defaultPassword);
      cy.getBySel("signin-submit").click();

      // Reload the page to simulate a new browser session
      cy.reload();

      // The user should be redirected to the sign‑in page
      cy.url().should("include", "/signin");
    });
  });

  context("Sign Out", () => {
    const username = "logout_user";

    beforeEach(() => {
      cy.request("POST", `${apiUrl}/users`, {
        firstName: "Logout",
        lastName: "User",
        username,
        password: defaultPassword,
      });
      cy.login(username, defaultPassword);
    });

    it("logs the user out and redirects to sign‑in", () => {
      cy.getBySel("sidenav-username").should("contain", username);

      // Use the custom XState logout command
      cy.logoutByXstate();

      cy.url().should("include", "/signin");
      cy.getBySel("signin-username").should("be.visible");
    });
