describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should allow a user to sign up, sign in, and sign out", () => {
    // 1. Sign Up Workflow
    cy.visit("/signup");
    cy.getBySel("signup-title").should("contain", "Sign Up");

    const uniqueUsername = `testuser_${Date.now()}`;
    cy.getBySel("signup-first-name").type("Cypress");
    cy.getBySel("signup-last-name").type("Tester");
    cy.getBySel("signup-username").type(uniqueUsername);
    cy.getBySel("signup-password").type("s3cret");
    cy.getBySel("signup-confirmPassword").type("s3cret");
    cy.getBySel("signup-submit").click();

    // After successful sign up, users are redirected to sign in
    cy.url().should("include", "/signin");

    // 2. Sign In Workflow with Remember Me
    cy.getBySel("signin-username").type(uniqueUsername);
    cy.getBySel("signin-password").type("s3cret");
    cy.getBySel("signin-remember-me").find("input").check();
    cy.getBySel("signin-submit").click();

    // Onboarding modal appears for new users without bank accounts; handle or logout
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-logout").click();

    cy.url().should("include", "/signin");
  });

  it("should log in with seeded user credentials and log out", () => {
    // Use existing seeded user (e.g. Healthier / tAt8O985Z)
    cy.fixture("users").then((users) => {
      const regularUser = users.users[0];
      cy.visit("/signin");

      cy.getBySel("signin-username").type(regularUser.username);
      cy.getBySel("signin-password").type(Cypress.env("defaultPassword") || "s3cret");
      cy.getBySel("signin-submit").click();

      // Verify successful login to main dashboard feed
      cy.url().should("not.include", "/signin");
      cy.getBySel("main").should("be.visible");

      // Log out via UI
      if (Cypress.config("viewportWidth") < Cypress.env("mobileViewportWidthBreakpoint")) {
        cy.getBySel("sidenav-toggle").click();
      }
      cy.getBySel("sidenav-signout").click();

      // Verify redirection back to sign in
      cy.url().should("include", "/signin");
      cy.getBySel("signin-submit").should("be.visible");
    });
  });

  it("should display validation errors on invalid sign-in attempt", () => {
    cy.visit("/signin");

    // Attempt login with incorrect credentials
    cy.getBySel("signin-username").type("nonexistentuser");
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    // Verify error banner is visible
    cy.getBySel("signin-error").should("be.visible");
    cy.getBySel("signin-error").should("contain", "Incorrect username or password.");
  });

  it("should validate required fields on the sign-in form", () => {
    cy.visit("/signin");

    // Submit button should be disabled initially or error when fields are touched/empty
    cy.getBySel("signin-username").type("user").clear();
    cy.getBySel("signin-password").type("pass").clear();

    cy.getBySel("signin-submit").should("be.disabled");
  });
});
