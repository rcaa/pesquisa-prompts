/// <reference types="cypress" />

import { isMobile } from "../../support/utils";

describe("Authentication", () => {
  const defaultPassword = Cypress.env("defaultPassword") || "s3cret";

  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should redirect unauthenticated user to signin page", () => {
    cy.visit("/");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should navigate between signin and signup pages", () => {
    cy.visit("/signin");
    cy.getBySel("signup").click();
    cy.location("pathname").should("equal", "/signup");

    cy.contains("Have an account? Sign In").click();
    cy.location("pathname").should("equal", "/signin");
  });

  it("should display validation errors on invalid fields in signin form", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").click();
    cy.getBySel("signin-password").click();
    cy.get("#username-helper-text")
      .should("be.visible")
      .and("contain", "Username is required");

    cy.getBySel("signin-password").type("abc").blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should display signin error on invalid credentials", () => {
    cy.visit("/signin");
    cy.getBySel("signin-username").type("nonexistent_user");
    cy.getBySel("signin-password").type("invalid_password");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error")
      .should("be.visible")
      .and("contain", "Incorrect username or password.");
  });

  it("should redirect to the home page after login", () => {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, defaultPassword);
      cy.location("pathname").should("equal", "/");
    });
  });

  it("should remember a user session after login when remember me is checked", () => {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, defaultPassword, true);
      cy.location("pathname").should("equal", "/");
      cy.reload();
      cy.location("pathname").should("equal", "/");
    });
  });

  it("should allow an authenticated user to logout", () => {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, defaultPassword);
      cy.location("pathname").should("equal", "/");

      if (isMobile()) {
        cy.getBySel("sidenav-toggle").click();
      }
      cy.getBySel("sidenav-signout").click();
      cy.location("pathname").should("equal", "/signin");
    });
  });

  it("should display validation errors on invalid fields in signup form", () => {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").click();
    cy.getBySel("signup-last-name").click();
    cy.get("#firstName-helper-text")
      .should("be.visible")
      .and("contain", "First Name is required");

    cy.getBySel("signup-username").click();
    cy.get("#lastName-helper-text")
      .should("be.visible")
      .and("contain", "Last Name is required");

    cy.getBySel("signup-password").click();
    cy.get("#username-helper-text")
      .should("be.visible")
      .and("contain", "Username is required");

    cy.getBySel("signup-password").type("123").blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    cy.getBySel("signup-password").clear().type("s3cret");
    cy.getBySel("signup-confirmPassword").type("differentPassword").blur();
    cy.get("#confirmPassword-helper-text")
      .should("be.visible")
      .and("contain", "Password does not match");

    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should allow a visitor to sign up, log in, and complete user onboarding", () => {
    const uniqueUsername = `testuser_${Date.now()}`;

    cy.visit("/signup");
    cy.getBySel("signup-title").should("be.visible");

    cy.getBySel("signup-first-name").type("New");
    cy.getBySel("signup-last-name").type("User");
    cy.getBySel("signup-username").type(uniqueUsername);
    cy.getBySel("signup-password").type(defaultPassword);
    cy.getBySel("signup-confirmPassword").type(defaultPassword);
    cy.getBySel("signup-submit").click();

    cy.location("pathname").should("equal", "/signin");

    cy.login(uniqueUsername, defaultPassword);

    // Step 1: Welcome Dialog
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Get Started with Real World App"
    );
    cy.getBySel("user-onboarding-next").click();

    // Step 2: Create Bank Account
    cy.getBySel("user-onboarding-dialog-title").should(
      "contain",
      "Create Bank Account"
    );
    cy.getBySel("bankaccount-bankName-input").type("Test Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    // Step 3: Finished
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").contains("Done").click();

    cy.getBySel("user-onboarding-dialog").should("not.be.visible");
    cy.location("pathname").should("equal", "/");
  });

  it("should allow a newly registered user to log out from the onboarding dialog", () => {
    const uniqueUsername = `onboard_logout_${Date.now()}`;

    cy.visit("/signup");
    cy.getBySel("signup-first-name").type("Onboard");
    cy.getBySel("signup-last-name").type("Logout");
    cy.getBySel("signup-username").type(uniqueUsername);
    cy.getBySel("signup-password").type(defaultPassword);
    cy.getBySel("signup-confirmPassword").type(defaultPassword);
    cy.getBySel("signup-submit").click();

    cy.location("pathname").should("equal", "/signin");
    cy.login(uniqueUsername, defaultPassword);

    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-logout").click();

    cy.location("pathname").should("equal", "/signin");
  });
});
