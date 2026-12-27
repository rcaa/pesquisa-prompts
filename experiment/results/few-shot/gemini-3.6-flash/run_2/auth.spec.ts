/// <reference types="cypress" />

describe("Authentication Flow", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("User Sign In", () => {
    beforeEach(() => {
      cy.visit("/signin");
    });

    it("should allow an existing user to sign in successfully", () => {
      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type("s3cret");
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("equal", "/");
      cy.getBySelLike("sidenav-user-name").should("be.visible");
    });

    it("should display an error message when signing in with invalid credentials", () => {
      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type("invalid-password");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password.");
    });

    it("should validate required fields and disable submission when inputs are invalid", () => {
      cy.getBySel("signin-username").focus().blur();
      cy.get("#username-helper-text")
        .should("be.visible")
        .and("contain", "Username is required");

      cy.getBySel("signin-password").type("123").blur();
      cy.get("#password-helper-text")
        .should("be.visible")
        .and("contain", "Password must contain at least 4 characters");

      cy.getBySel("signin-submit").should("be.disabled");
    });

    it("should allow remember me selection during sign in", () => {
      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type("s3cret");
      cy.getBySel("signin-remember-me").find("input").check().should("be.checked");
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("equal", "/");
    });
  });

  describe("User Sign Up", () => {
    beforeEach(() => {
      cy.visit("/signup");
    });

    it("should allow a new user to register and navigate to onboarding", () => {
      cy.getBySel("signup-first-name").type("Jane");
      cy.getBySel("signup-last-name").type("Doe");
      cy.getBySel("signup-username").type("JaneDoeTest");
      cy.getBySel("signup-password").type("s3cret");
      cy.getBySel("signup-confirmPassword").type("s3cret");
      cy.getBySel("signup-submit").click();

      cy.getBySel("user-onboarding-dialog").should("be.visible");
      cy.getBySel("user-onboarding-dialog-title").should(
        "contain",
        "Get Started with Real World App"
      );
    });

    it("should display validation errors when fields are empty or invalid", () => {
      cy.getBySel("signup-first-name").focus().blur();
      cy.get("#firstName-helper-text")
        .should("be.visible")
        .and("contain", "First Name is required");

      cy.getBySel("signup-last-name").focus().blur();
      cy.get("#lastName-helper-text")
        .should("be.visible")
        .and("contain", "Last Name is required");

      cy.getBySel("signup-username").focus().blur();
      cy.get("#username-helper-text")
        .should("be.visible")
        .and("contain", "Username is required");

      cy.getBySel("signup-password").type("123").blur();
      cy.get("#password-helper-text")
        .should("be.visible")
        .and("contain", "Password must contain at least 4 characters");

      cy.getBySel("signup-confirmPassword").type("1234").blur();
      cy.get("#confirmPassword-helper-text")
        .should("be.visible")
        .and("contain", "Password does not match");

      cy.getBySel("signup-submit").should("be.disabled");
    });
  });

  describe("Session Persistence and Protected Routes", () => {
    it("should redirect unauthorized user to signin page when accessing protected routes", () => {
      cy.visit("/personal");
      cy.location("pathname").should("equal", "/signin");

      cy.visit("/settings");
      cy.location("pathname").should("equal", "/signin");

      cy.visit("/bankaccounts");
      cy.location("pathname").should("equal", "/signin");
    });

    it("should allow a signed-in user to log out", () => {
      cy.loginByApi("Katharina_Bernier");
      cy.visit("/");

      cy.logoutByXstate();
      cy.location("pathname").should("equal", "/signin");

      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });
  });
});
