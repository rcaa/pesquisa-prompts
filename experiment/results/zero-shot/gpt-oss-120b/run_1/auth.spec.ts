/// <reference types="cypress" />

import faker from "faker";

describe("Authentication", () => {
  const existingUsername = "testuser"; // default seeded user
  const defaultPassword = Cypress.env("defaultPassword");

  before(() => {
    // Reset DB to known state
    cy.task("db:seed");
  });

  beforeEach(() => {
    // Ensure we start from a clean page
    cy.visit("/");
  });

  /**
   * Helper to assert that a user is logged in by checking the sidenav username.
   */
  const assertLoggedIn = (username: string) => {
    cy.getBySel("sidenav-username").should("contain", username);
    cy.location("pathname").should("not.eq", "/signin");
  };

  /**
   * Helper to assert that we are on the sign‑in page.
   */
  const assertOnSignIn = () => {
    cy.location("pathname").should("eq", "/signin");
    cy.getBySel("signin-submit").should("be.visible");
  };

  it("shows validation errors on empty sign‑in form", () => {
    cy.visit("/signin");
    // Touch the fields to trigger validation
    cy.getBySel("signin-username").focus().blur();
    cy.getBySel("signin-password").focus().blur();

    // Helper text should contain required messages
    cy.getBySel("signin-username")
      .parent()
      .should("contain", "Username is required");
    cy.getBySel("signin-password")
      .parent()
      .should("contain", "Enter your password");

    // Submit button should be disabled because the form is invalid
    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("prevents login with invalid credentials", () => {
    cy.visit("/signin");
    cy.getBySel("signin-username").type(existingUsername);
    cy.getBySel("signin-password").type("wrongPassword");
    cy.getBySel("signin-submit").click();

    // Expect an error alert to appear
    cy.getBySel("signin-error")
      .should("be.visible")
      .and("contain", "Incorrect username or password");
  });

  it("allows a user to sign up and automatically logs them in", () => {
    const newUser = {
      firstName: faker.name.firstName(),
      lastName: faker.name.lastName(),
      username: `cypress_${Date.now()}`,
      password: "Password123",
    };

    cy.visit("/signup");

    cy.getBySel("signup-first-name").type(newUser.firstName);
    cy.getBySel("signup-last-name").type(newUser.lastName);
    cy.getBySel("signup-username").type(newUser.username);
    cy.getBySel("signup-password").type(newUser.password);
    cy.getBySel("signup-confirmPassword").type(newUser.password);
    cy.getBySel("signup-submit").click();

    // After successful sign‑up the user onboarding dialog appears
    cy.getBySel("user-onboarding-dialog")
      .should("be.visible")
      .within(() => {
        cy.getBySel("user-onboarding-dialog-title").should(
          "contain",
          "Get Started with Real World App"
        );
      });

    // Close onboarding (click Next twice) to reach the main UI
    cy.getBySel("user-onboarding-next").click();
    cy.getBySel("user-onboarding-next").click();

    // Finally we should be logged in
    assertLoggedIn(newUser.username);
  });

  it("allows an existing user to sign in", () => {
    cy.login(existingUsername, defaultPassword);
    assertLoggedIn(existingUsername);
  });

  it("persists session when 'Remember me' is checked", () => {
    cy.login(existingUsername, defaultPassword, true);
    assertLoggedIn(existingUsername);

    // Reload the page – the session should survive
    cy.reload();
    assertLoggedIn(existingUsername);
  });

  it("logs out correctly and redirects to sign‑in page", () => {
    // Ensure we are logged in first
    cy.login(existingUsername, defaultPassword);
    assertLoggedIn(existingUsername);

    // Use the XState logout command (the app uses XState for auth)
    cy.logoutByXstate();

    // After logout we should be back on the sign‑in page
    assertOnSignIn();
  });

  it("shows validation errors on sign‑up form", () => {
    cy.visit("/signup");

    // Fill everything except password confirmation mismatch
    cy.getBySel("signup-first-name").type("John");
    cy.getBySel("signup-last-name").type("Doe");
    cy.getBySel("signup-username").type(`cypress_${Date.now()}`);
    cy.getBySel("signup-password").type("Password123");
    cy.getBySel("signup-confirmPassword").type("DifferentPassword");

    // The submit button should stay disabled because of validation
    cy.getBySel("signup-submit").should("be.disabled");

    // Trigger blur on confirmPassword to show the error
    cy.getBySel("signup-confirmPassword").focus().blur();

    cy.getBySel("signup-confirmPassword")
      .parent()
      .should("contain", "Password does not match");
  });
});
