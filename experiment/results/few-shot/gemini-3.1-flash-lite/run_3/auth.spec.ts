/// <reference types="cypress" />

describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("Sign Up", () => {
    it("should allow a new user to sign up", () => {
      cy.visit("/signup");

      cy.getBySel("signup-first-name").type("John");
      cy.getBySel("signup-last-name").type("Doe");
      cy.getBySel("signup-username").type("johndoe");
      cy.getBySel("signup-password").type("s3cureP@ssword");
      cy.getBySel("signup-confirmPassword").type("s3cureP@ssword");
      cy.getBySel("signup-submit").click();

      cy.location("pathname").should("equal", "/signin");
    });

    it("should show validation errors for invalid input", () => {
      cy.visit("/signup");

      cy.getBySel("signup-username").type("a").clear();
      cy.getBySel("signup-password").type("123");
      cy.getBySel("signup-confirmPassword").type("456");

      cy.getBySel("signup-username").blur();
      cy.contains("Username is required").should("be.visible");
      cy.contains("Password must contain at least 4 characters").should("be.visible");
      cy.contains("Password does not match").should("be.visible");
      cy.getBySel("signup-submit").should("be.disabled");
    });
  });

  describe("Sign In", () => {
    it("should allow an existing user to sign in", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("Katharina_Bernier");
      cy.getBySel("signin-password").type("s3cureP@ssword");
      cy.getBySel("signin-submit").click();

      cy.location("pathname").should("equal", "/");
      cy.getBySel("sidenav-username").should("contain", "Katharina_Bernier");
    });

    it("should show error for incorrect credentials", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("wronguser");
      cy.getBySel("signin-password").type("wrongpassword");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error").should("be.visible").and("contain", "Incorrect username or password.");
    });
  });

  describe("Session and Logout", () => {
    it("should persist session and allow logout", () => {
      cy.login("Katharina_Bernier", "s3cureP@ssword");
      cy.visit("/");
      cy.getBySel("sidenav-username").should("be.visible");

      cy.getBySel("sidenav-signout").click();
      cy.location("pathname").should("equal", "/signin");
      
      // Verify session is cleared by checking auth status
      cy.request({
        url: `${Cypress.env("apiUrl")}/checkAuth`,
        failOnStatusCode: false,
      }).its("status").should("equal", 401);
    });

    it("should redirect unauthenticated users to signin", () => {
      cy.visit("/");
      cy.location("pathname").should("equal", "/signin");
    });
  });
});
