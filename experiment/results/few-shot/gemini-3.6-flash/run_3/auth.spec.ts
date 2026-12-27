/// <reference types="cypress" />

describe("Authentication", () => {
  const defaultPassword = Cypress.env("defaultPassword") || "s3cret";

  beforeEach(() => {
    cy.task("db:seed");
    cy.server();
    cy.route("POST", "/login").as("loginUser");
    cy.route("POST", "/users").as("signupUser");
    cy.route("POST", "/logout").as("logoutUser");
  });

  describe("User Sign-Up", () => {
    beforeEach(() => {
      cy.visit("/signup");
    });

    it("should allow a new user to sign up and redirect to the sign-in page", () => {
      cy.getBySel("signup-title").should("be.visible").and("contain", "Sign Up");

      cy.getBySel("signup-first-name").type("Jane");
      cy.getBySel("signup-last-name").type("Doe");
      cy.getBySel("signup-username").type("janedoe");
      cy.getBySel("signup-password").type("password123");
      cy.getBySel("signup-confirmPassword").type("password123");

      cy.getBySel("signup-submit").should("not.be.disabled").click();

      cy.wait("@signupUser").its("status").should("equal", 201);
      cy.location("pathname").should("equal", "/signin");
    });

    it("should display validation errors when required fields are missing", () => {
      cy.getBySel("signup-first-name").focus().blur();
      cy.contains("First Name is required").should("be.visible");

      cy.getBySel("signup-last-name").focus().blur();
      cy.contains("Last Name is required").should("be.visible");

      cy.getBySel("signup-username").focus().blur();
      cy.contains("Username is required").should("be.visible");

      cy.getBySel("signup-password").focus().blur();
      cy.contains("Enter your password").should("be.visible");

      cy.getBySel("signup-confirmPassword").focus().blur();
      cy.contains("Confirm your password").should("be.visible");

      cy.getBySel("signup-submit").should("be.disabled");
    });

    it("should display an error if password and confirm password do not match", () => {
      cy.getBySel("signup-first-name").type("Jane");
      cy.getBySel("signup-last-name").type("Doe");
      cy.getBySel("signup-username").type("janedoe");
      cy.getBySel("signup-password").type("password123");
      cy.getBySel("signup-confirmPassword").type("mismatch123");
      cy.getBySel("signup-confirmPassword").blur();

      cy.contains("Password does not match").should("be.visible");
      cy.getBySel("signup-submit").should("be.disabled");
    });

    it("should display an error if password is less than 4 characters", () => {
      cy.getBySel("signup-password").type("123").blur();

      cy.contains("Password must contain at least 4 characters").should("be.visible");
      cy.getBySel("signup-submit").should("be.disabled");
    });
  });

  describe("User Sign-In", () => {
    beforeEach(() => {
      cy.visit("/signin");
    });

    it("should sign in successfully with valid credentials", () => {
      cy.getBySel("signin-username").type("Heath93");
      cy.getBySel("signin-password").type(defaultPassword);
      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("equal", 200);
      cy.location("pathname").should("not.equal", "/signin");
    });

    it("should display an error message with invalid credentials", () => {
      cy.getBySel("signin-username").type("Heath93");
      cy.getBySel("signin-password").type("wrongpassword");
      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("equal", 401);
      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password.");
    });

    it("should disable submit button when fields are invalid", () => {
      cy.getBySel("signin-username").focus().blur();
      cy.contains("Username is required").should("be.visible");

      cy.getBySel("signin-password").focus().blur();
      cy.contains("Enter your password").should("be.visible");

      cy.getBySel("signin-submit").should("be.disabled");
    });

    it("should navigate to the sign-up page when clicking the sign-up link", () => {
      cy.getBySel("signup").click();
      cy.location("pathname").should("equal", "/signup");
    });
  });

  describe("Session Management & Navigation Guards", () => {
    it("should log out an authenticated user", () => {
      cy.login("Heath93", defaultPassword);

      cy.getBySel("sidenav-signout").click();
      cy.wait("@logoutUser").its("status").should("equal", 302);
      cy.location("pathname").should("equal", "/signin");
    });

    it("should redirect unauthenticated users to the sign-in page when accessing protected routes", () => {
      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");

      cy.visit("/bankaccounts");
      cy.location("pathname").should("equal", "/signin");

      cy.visit("/settings");
      cy.location("pathname").should("equal", "/signin");
    });

    it("should remember user session when 'Remember me' is checked", () => {
      cy.visit("/signin");
      cy.getBySel("signin-username").type("Heath93");
      cy.getBySel("signin-password").type(defaultPassword);
      cy.getBySel("signin-remember-me").find("input").check();
      cy.getBySel("signin-submit").click();

      cy.wait("@loginUser").its("status").should("equal", 200);
      cy.location("pathname").should("not.equal", "/signin");
      cy.getCookie("connect.sid").should("exist");
    });
  });
});
