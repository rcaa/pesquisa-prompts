/// <reference types="cypress" />

import { isMobile } from "../../support/utils";

describe("User Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("POST", "/users").as("signup");
    cy.route("POST", "/login").as("login");
    cy.route("POST", "/logout").as("logout");
  });

  it("should redirect unauthenticated user to signin page", () => {
    cy.visit("/");
    cy.location("pathname").should("equal", "/signin");
  });

  it("should navigate to the sign-up page from the sign-in page", () => {
    cy.visit("/signin");
    cy.getBySel("signup").click();

    cy.location("pathname").should("equal", "/signup");
    cy.getBySel("signup-title").should("be.visible").and("contain", "Sign Up");
  });

  it("should display signup errors on invalid empty fields", () => {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").find("input").type("abc").clear().blur();
    cy.get("#firstName-helper-text").should("be.visible").and("contain", "First Name is required");

    cy.getBySel("signup-last-name").find("input").type("abc").clear().blur();
    cy.get("#lastName-helper-text").should("be.visible").and("contain", "Last Name is required");

    cy.getBySel("signup-username").find("input").type("abc").clear().blur();
    cy.get("#username-helper-text").should("be.visible").and("contain", "Username is required");

    cy.getBySel("signup-password").find("input").type("abc").clear().blur();
    cy.get("#password-helper-text").should("be.visible").and("contain", "Enter your password");

    cy.getBySel("signup-confirmPassword").find("input").type("abc").clear().blur();
    cy.get("#confirmPassword-helper-text").should("be.visible").and("contain", "Confirm your password");

    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should display signup error on password mismatch", () => {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").find("input").type("Jane");
    cy.getBySel("signup-last-name").find("input").type("Doe");
    cy.getBySel("signup-username").find("input").type("janedoe");
    cy.getBySel("signup-password").find("input").type("password123");
    cy.getBySel("signup-confirmPassword").find("input").type("password456").blur();

    cy.get("#confirmPassword-helper-text")
      .should("be.visible")
      .and("contain", "Password does not match");
    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should display signin errors on empty or invalid inputs", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").find("input").focus().blur();
    cy.get("#username-helper-text").should("be.visible").and("contain", "Username is required");

    cy.getBySel("signin-password").find("input").type("123").blur();
    cy.get("#password-helper-text")
      .should("be.visible")
      .and("contain", "Password must contain at least 4 characters");

    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should display signin error on invalid credentials", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").find("input").type("invalidUser");
    cy.getBySel("signin-password").find("input").type("invalidPassword");
    cy.getBySel("signin-submit").click();

    cy.wait("@login");
    cy.getBySel("signin-error").should("be.visible");
  });

  it("should allow a visitor to sign-up, login, and logout", () => {
    const uniqueId = Date.now();
    const newUser = {
      firstName: "Test",
      lastName: "User",
      username: `testuser_${uniqueId}`,
      password: "password123",
    };

    cy.visit("/signup");
    cy.getBySel("signup-first-name").find("input").type(newUser.firstName);
    cy.getBySel("signup-last-name").find("input").type(newUser.lastName);
    cy.getBySel("signup-username").find("input").type(newUser.username);
    cy.getBySel("signup-password").find("input").type(newUser.password);
    cy.getBySel("signup-confirmPassword").find("input").type(newUser.password);
    cy.getBySel("signup-submit").click();

    cy.wait("@signup").its("status").should("equal", 201);
    cy.location("pathname").should("equal", "/signin");

    cy.login(newUser.username, newUser.password);

    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title")
      .should("be.visible")
      .and("contain", "Get Started with Real World App");

    cy.getBySel("user-onboarding-logout").click();
    cy.location("pathname").should("equal", "/signin");
  });

  it("should log in with an existing user and log out via sidenav", () => {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, Cypress.env("defaultPassword"));
      cy.location("pathname").should("equal", "/");

      if (isMobile()) {
        cy.getBySel("sidenav-toggle").click();
      }

      cy.getBySel("sidenav-username").should("contain", user.username);
      cy.getBySel("sidenav-signout").click();
      cy.location("pathname").should("equal", "/signin");
    });
  });

  it("should remember a user session after login with remember me", () => {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, Cypress.env("defaultPassword"), true);

      cy.location("pathname").should("equal", "/");
      cy.getCookie("connect.sid").should("have.property", "expiry");

      cy.reload();
      cy.location("pathname").should("equal", "/");
    });
  });

  it("should not remember a user session after login without remember me", () => {
    cy.database("find", "users").then((user: any) => {
      cy.login(user.username, Cypress.env("defaultPassword"), false);

      cy.location("pathname").should("equal", "/");
      cy.getCookie("connect.sid").then((cookie) => {
        expect(cookie?.expiry).to.be.undefined;
      });
    });
  });
});
