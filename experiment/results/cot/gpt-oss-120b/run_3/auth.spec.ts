/// <reference types="cypress" />

import faker from "faker";

describe("Authentication", () => {
  const defaultPassword = Cypress.env("defaultPassword") as string;

  /**
   * Seed the in‑memory DB before the whole suite runs.
   * The seed creates a default user (username: testuser) that we can use for login tests.
   */
  before(() => {
    cy.task("db:seed");
  });

  /**
   * Ensure each test starts with a clean session.
   */
  beforeEach(() => {
    cy.clearCookies();
    cy.clearLocalStorage();
  });

  /**
   * -------------------------------------------------------------------------
   * Sign‑up flow
   * -------------------------------------------------------------------------
   */
  describe("Sign‑up", () => {
    const newUser = {
      firstName: faker.name.firstName(),
      lastName: faker.name.lastName(),
      username: `cypress_${Date.now()}`,
      password: "Password123",
    };

    it("shows validation errors for empty fields", () => {
      cy.visit("/signup");
      cy.getBySel("signup-submit").click();

      // All fields are required – check the error messages appear
      cy.getBySel("signup-first-name")
        .parent()
        .should("contain.text", "First Name is required");
      cy.getBySel("signup-last-name")
        .parent()
        .should("contain.text", "Last Name is required");
      cy.getBySel("signup-username")
        .parent()
        .should("contain.text", "Username is required");
      cy.getBySel("signup-password")
        .parent()
        .should("contain.text", "Enter your password");
      cy.getBySel("signup-confirmPassword")
        .parent()
        .should("contain.text", "Confirm your password");
    });

    it("shows validation error when passwords do not match", () => {
      cy.visit("/signup");
      cy.getBySel("signup-first-name").type(newUser.firstName);
      cy.getBySel("signup-last-name").type(newUser.lastName);
      cy.getBySel("signup-username").type(newUser.username);
      cy.getBySel("signup-password").type(newUser.password);
      cy.getBySel("signup-confirmPassword").type("differentPassword");
      cy.getBySel("signup-submit").click();

      cy.getBySel("signup-confirmPassword")
        .parent()
        .should("contain.text", "Password does not match");
    });

    it("creates a new account and logs the user in", () => {
      cy.visit("/signup");
      cy.getBySel("signup-first-name").type(newUser.firstName);
      cy.getBySel("signup-last-name").type(newUser.lastName);
      cy.getBySel("signup-username").type(newUser.username);
      cy.getBySel("signup-password").type(newUser.password);
      cy.getBySel("signup-confirmPassword").type(newUser.password);
      cy.getBySel("signup-submit").click();

      // Successful sign‑up redirects to the home page ("/")
      cy.location("pathname", { timeout: 10000 }).should("eq", "/");

      // The side navigation should now display the newly created username
      cy.getBySel("sidenav-username").should("contain.text", newUser.username);
    });
  });

  /**
   * -------------------------------------------------------------------------
   * Sign‑in flow
   * -------------------------------------------------------------------------
   */
  describe("Sign‑in", () => {
    const existingUser = {
      username: "testuser", // default seeded user
      password: defaultPassword,
    };

    it("shows validation errors when fields are empty", () => {
      cy.visit("/signin");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-username")
        .parent()
        .should("contain.text", "Username is required");
      cy.getBySel("signin-password")
        .parent()
        .should("contain.text", "Enter your password");
    });

    it("rejects invalid credentials", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type("nonexistent");
      cy.getBySel("signin-password").type("wrongpass");
      cy.getBySel("signin-submit").click();

      // The auth machine puts an error message in the UI
      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain.text", "Incorrect username or password");
    });

    it("logs in a seeded user successfully", () => {
      cy.login(existingUser.username, existingUser.password);

      // After login we should be on the home page
      cy.location("pathname", { timeout: 10000 }).should("eq", "/");

      // Username appears in the side navigation
      cy.getBySel("sidenav-username").should("contain.text", existingUser.username);
    });

    it("persists session when 'Remember me' is checked", () => {
      // Log in with remember flag
      cy.login(existingUser.username, existingUser.password, true);

      // Reload the page – the session cookie should still be valid
      cy.reload();

      // Still on the home page and user is still shown
      cy.location("pathname").should("eq", "/");
      cy.getBySel("sidenav-username").should("contain.text", existingUser.username);
    });
  });

  /**
   * -------------------------------------------------------------------------
   * Logout & unauthenticated redirection
   * -------------------------------------------------------------------------
   */
  describe("Logout & protected routes", () => {
    const user = {
      username: "testuser",
      password: defaultPassword,
    };

    beforeEach(() => {
      // Ensure we start each test logged in
      cy.login(user.username, user.password);
      cy.location("pathname").should("eq", "/");
    });

    it("logs out via XState command and redirects to sign‑in", () => {
      // Use the custom command that triggers the XState logout flow
      cy.logoutByXstate();

      // After logout the app redirects to /signin
      cy.location("pathname", { timeout: 10000 }).should("eq", "/signin");

      // The sign‑in form should be visible
      cy.getBySel("signin-username").should("be.visible");
    });

    it("prevents access to protected pages when not authenticated", () => {
      // First logout
      cy.logoutByXstate();

      // Directly visit a protected route (home)
      cy.visit("/", { failOnStatusCode: false });

      // Should be redirected back to sign‑in
      cy.location("pathname", { timeout: 10000 }).should("eq", "/signin");
      cy.getBySel("signin-username").should("be.visible");
    });
  });
});
