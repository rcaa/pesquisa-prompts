describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should allow a user to sign up and complete onboarding", () => {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").type("John");
    cy.getBySel("signup-last-name").type("Doe");
    cy.getBySel("signup-username").type("johndoe");
    cy.getBySel("signup-password").type("s3cret");
    cy.getBySel("signup-confirmPassword").type("s3cret");
    cy.getBySel("signup-submit").click();

    // Verify redirection to onboarding
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Get Started");
  });

  it("should allow a user to sign in and redirect to the dashboard", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("Katharina_Bernier");
    cy.getBySel("signin-password").type("s3cret");
    cy.getBySel("signin-submit").click();

    cy.location("pathname").should("equal", "/");
    cy.getBySel("sidenav-username").should("contain", "Katharina_Bernier");
  });

  it("should show error message for invalid credentials", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("wronguser");
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error").should("be.visible");
  });

  it("should validate form fields on sign up", () => {
    cy.visit("/signup");

    // Password too short
    cy.getBySel("signup-password").type("123");
    cy.getBySel("signup-submit").should("be.disabled");
    
    // Passwords do not match
    cy.getBySel("signup-password").clear().type("password123");
    cy.getBySel("signup-confirmPassword").type("different");
    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should persist session on page reload", () => {
    cy.loginByXstate("Katharina_Bernier");
    cy.visit("/");
    cy.getBySel("sidenav-username").should("contain", "Katharina_Bernier");

    cy.reload();

    cy.getBySel("sidenav-username").should("contain", "Katharina_Bernier");
  });

  it("should allow a user to sign out", () => {
    cy.loginByXstate("Katharina_Bernier");
    cy.visit("/");
    
    // Logout via UI
    cy.getBySel("sidenav-signout").click();

    cy.location("pathname").should("equal", "/signin");
    cy.getBySel("signin-username").should("be.visible");
  });
});
