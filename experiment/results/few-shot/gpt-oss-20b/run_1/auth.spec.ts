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

      // The sign‑up form posts to /signup which returns 201
      cy.wait("@createUser").its("status").should("eq", 201);

      // After successful sign‑up the user is automatically logged in
      cy.location("pathname").should("eq", "/");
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

    it("shows error when passwords do not match", () => {
      cy.visit("/signup");

      cy.getBySel("signup-password").type("secret123");
      cy.getBySel("signup-confirmPassword").type("different");

      cy.getBySel("signup-confirmPassword")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain", "Password does not match");
    });
  });

  context("Sign In", () => {
    const testUser = {
      username: "testuser",
      password: defaultPassword,
    };

    beforeEach(() => {
      // Ensure the test user exists
      cy.request("POST", `${apiUrl}/signup`, {
        firstName: "Test",
        lastName: "User",
        username: testUser.username,
        password: testUser.password,
      });
    });

    it("allows a registered user to log in via UI", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(testUser.username);
      cy.getBySel("signin-password").type(testUser.password);
      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("eq", 200);

      cy.location("pathname").should("eq", "/");
      cy.getBySel("sidenav-username").should("contain", testUser.username);
    });

    it("shows error message for invalid credentials", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("nonexistent");
      cy.getBySel("signin-password").type("wrongpass");
      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("eq", 401);

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password.");
    });

    it("persists session when 'Remember me' is checked", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(testUser.username);
      cy.getBySel("signin-password").type(testUser.password);
      cy.getBySel("signin-remember-me").find("input").check();
      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("eq", 200);

      // Reload the page to simulate a new browser session
      cy.reload();

      // The auth service should automatically fetch the user profile
      cy.wait("@getUserProfile").its("status").should("eq", 200);

      cy.getBySel("sidenav-username").should("contain", testUser.username);
    });

    it("does not persist session when 'Remember me' is unchecked", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type(testUser.username);
      cy.getBySel("signin-password").type(testUser.password);
      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("eq", 200);

      cy.reload();

      // After reload, the user should be unauthenticated
      cy.wait("@getUserProfile").its("status").should("eq", 401);

      cy.location("pathname").should("eq", "/signin");
    });
  });

  context("Sign Out", () => {
    const testUser = {
      username: "logoutuser",
      password: defaultPassword,
    };

    beforeEach(() => {
      cy.request("POST", `${apiUrl}/signup`, {
        firstName: "Logout",
        lastName: "User",
        username: testUser.username,
        password: testUser.password,
      });
      cy.login(testUser.username, testUser.password);
    });

    it("logs the user out and redirects to sign‑in page", () => {
      cy.getBySel("sidenav-username").
