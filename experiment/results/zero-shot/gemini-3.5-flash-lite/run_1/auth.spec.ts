describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should allow a user to sign up", () => {
    cy.visit("/signup");
    cy.getBySel("signup-title").should("be.visible");

    cy.getBySel("signup-first-name").type("Test");
    cy.getBySel("signup-last-name").type("User");
    cy.getBySel("signup-username").type("testuser");
    cy.getBySel("signup-password").type("s3cret");
    cy.getBySel("signup-confirmPassword").type("s3cret");

    cy.getBySel("signup-submit").click();

    cy.location("pathname").should("equal", "/signin");
  });

  it("should display validation errors on sign-up form when fields are invalid", () => {
    cy.visit("/signup");

    cy.getBySel("signup-first-name").focus().blur();
    cy.getBySel("signup-last-name").focus().blur();
    cy.getBySel("signup-username").focus().blur();
    cy.getBySel("signup-password").focus().blur();
    cy.getBySel("signup-confirmPassword").focus().blur();

    cy.getBySel("signup-submit").should("be.disabled");
  });

  it("should allow an existing user to sign in, complete onboarding, and sign out", () => {
    cy.fixture("users").then((json) => {
      const user = json.users[0];

      cy.visit("/signin");
      cy.getBySel("signin-username").type(user.username);
      cy.getBySel("signin-password").type("s3cret");
      cy.getBySel("signin-submit").click();

      // Onboarding dialog appears for seeded users without a bank account or during onboarding flow
      cy.getBySel("user-onboarding-dialog").should("be.visible");
      cy.getBySel("user-onboarding-dialog-title").should("contain", "Get Started with Real World App");
      cy.getBySel("user-onboarding-next").click();

      // Bank account step
      cy.getBySel("bankaccount-bankName-input").type("Test Bank");
      cy.getBySel("bankaccount-routingNumber-input").type("123456789");
      cy.getBySel("bankaccount-accountNumber-input").type("987654321");
      cy.getBySel("bankaccount-submit").click();

      // Finished step
      cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
      cy.getBySel("user-onboarding-next").click();

      // Main app view
      cy.location("pathname").should("equal", "/");
      cy.getBySel("sidenav-signout").click();
      cy.location("pathname").should("equal", "/signin");
    });
  });

  it("should display an error message when signing in with incorrect credentials", () => {
    cy.visit("/signin");
    cy.getBySel("signin-username").type("nonexistent");
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error").should("be.visible");
    cy.getBySel("signin-error").should("contain", "Incorrect username or password.");
  });

  it("should remember user session when 'Remember me' is checked", () => {
    cy.fixture("users").then((json) => {
      const user = json.users[0];

      cy.visit("/signin");
      cy.getBySel("signin-username").type(user.username);
      cy.getBySel("signin-password").type("s3cret");
      cy.getBySel("signin-remember-me").find("input").check({ force: true });
      cy.getBySel("signin-submit").click();

      // Verify redirection past sign-in indicating successful authenticated session
      cy.location("pathname").should("not.equal", "/signin");

      // Verify checkAuth endpoint confirms authentication
      cy.request("GET", `${Cypress.env("apiUrl")}/checkAuth`).then((response) => {
        expect(response.status).to.eq(200);
        expect(response.body.user.username).to.eq(user.username);
      });
    });
  });
});
