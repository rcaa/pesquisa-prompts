/// <reference types="cypress" />

// cypress/tests/ui/auth.spec.ts
import { faker } from "faker";

describe("Authentication Flow", () => {
  const apiUrl = Cypress.env("apiUrl");
  const defaultPassword = Cypress.env("defaultPassword") || "password123";

  beforeEach(() => {
    // Reset database before each test
    cy.task("db:seed");
  });

  context("Sign Up", () => {
    it("should allow a new user to sign up and redirect to dashboard", () => {
      const firstName = faker.name.firstName();
      const lastName = faker.name.lastName();
      const username = faker.internet.userName().toLowerCase();
      const password = "testpass";

      cy.visit("/signup");
      cy.getBySel("signup-first-name").type(firstName);
      cy.getBySel("signup-last-name").type(lastName);
      cy.getBySel("signup-username").type(username);
      cy.getBySel("signup-password").type(password);
      cy.getBySel("signup-confirmPassword").type(password);
      cy.getBySel("signup-submit").click();

      // Should redirect to dashboard (home page)
      cy.url().should("eq", `${Cypress.config("baseUrl")}/`);
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("should show validation errors for missing fields", () => {
      cy.visit("/signup");
      cy.getBySel("signup-submit").click();

      cy.getBySel("signup-first-name")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "First Name is required");
      cy.getBySel("signup-last-name")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Last Name is required");
      cy.getBySel("signup-username")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Username is required");
      cy.getBySel("signup-password")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Enter your password");
      cy.getBySel("signup-confirmPassword")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Confirm your password");
    });

    it("should show error when passwords do not match", () => {
      cy.visit("/signup");
      cy.getBySel("signup-password").type("abcde");
      cy.getBySel("signup-confirmPassword").type("abcdf");
      cy.getBySel("signup-submit").click();

      cy.getBySel("signup-confirmPassword")
        .parent()
        .find(".MuiFormHelperText-root")
        .should("contain.text", "Password does not match");
    });
  });

  context("Sign In", () => {
    const username = "testuser";
    const password = defaultPassword;

    beforeEach(() => {
      // Create a user via API
      cy.request("POST", `${apiUrl}/users`, {
        firstName: "Test",
        lastName: "User",
        username,
        password,
      });
    });

    it("should sign in with valid credentials and redirect to dashboard", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(password);
      cy.getBySel("signin-submit").click();

      cy.url().should("eq", `${Cypress.config("baseUrl")}/`);
      cy.getBySel("list-skeleton").should("not.be.visible");
      cy.getBySelLike("transaction-item").should("have.length.greaterThan", 0);
    });

    it("should show error for invalid credentials", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type("wrongpass");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain.text", "Incorrect username or password.");
    });

    it("should persist session when 'Remember me' is checked", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(password);
      cy.getBySel("signin-remember-me").find("input").check();
      cy.getBySel("signin-submit").click();

      // Close and reopen the browser session
      cy.clearCookies();
      cy.visit("/signin");
      cy.getBySel("signin-username").should("have.value", username);
    });

    it("should redirect to original page after login", () => {
      // Attempt to visit a protected route
      cy.visit("/transactions");
      // Should redirect to signin
      cy.url().should("include", "/signin");

      // Login
      cy.getBySel("signin-username").type(username);
      cy.getBySel("signin-password").type(password);
      cy.getBySel("signin-submit").click();

      // Should redirect back to /transactions
      cy.url().should("include", "/transactions");
    });
  });

  context("Sign Out", () => {
    const username = "logoutuser";
    const password = defaultPassword;

    beforeEach(() => {
      cy.request("POST", `${apiUrl}/users`, {
        firstName: "Logout",
        lastName: "User",
        username,
        password,
      });
      cy.login(username, password);
    });

    it("should log out and redirect to signin", () => {
      cy.visit("/");
      cy.getBySel("sidenav-username").should("contain.text", username);
      cy.logoutByXstate();

      cy.url().should("include", "/signin");
      cy.getBySel("signin-username").should("be.visible");
    });
  });

  context("Form Validation", () => {
    it("should disable submit button when form is invalid", () => {
      cy.visit("/signin");
      cy.getBySel("signin-submit").should("be.disabled");
      cy.getBySel("signin-username").type("user");
      cy.getBySel("signin-submit").should("be.disabled");
      cy.getBySel("signin-password").type("pass");
      cy.getBySel("signin-submit").should("not.be.disabled");
    });
  });
});
