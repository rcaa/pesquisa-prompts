/// <reference types="cypress" />

describe("Authentication", () => {
  beforeEach(() => {
    cy.task("db:seed");
  });

  it("should allow a user to sign up, complete onboarding, and sign out", () => {
    const randomSuffix = Date.now();
    const newUser = {
      firstName: "Test",
      lastName: "User",
      username: `testuser_${randomSuffix}`,
      password: "s3cretPassword",
    };

    cy.visit("/signup");

    cy.getBySel("signup-title").should("contain", "Sign Up");
    cy.getBySel("signup-first-name").type(newUser.firstName);
    cy.getBySel("signup-last-name").type(newUser.lastName);
    cy.getBySel("signup-username").type(newUser.username);
    cy.getBySel("signup-password").type(newUser.password);
    cy.getBySel("signup-confirmPassword").type(newUser.password);
    cy.getBySel("signup-submit").click();

    // After sign up, user is redirected to sign in or onboarding depending on flow; let's check sign in page or log in.
    cy.location("pathname", { timeout: 10000 }).should("include", "/signin");

    // Sign in with the newly created user
    cy.getBySel("signin-username").type(newUser.username);
    cy.getBySel("signin-password").type(newUser.password);
    cy.getBySel("signin-submit").click();

    // Onboarding dialog should appear for new users without bank accounts
    cy.getBySel("user-onboarding-dialog").should("be.visible");
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Get Started with Real World App");
    cy.getBySel("user-onboarding-next").click();

    // Step Two: Bank Account Creation
    cy.getBySel("bankaccount-bankName-input").type("Test Bank");
    cy.getBySel("bankaccount-routingNumber-input").type("123456789");
    cy.getBySel("bankaccount-accountNumber-input").type("987654321");
    cy.getBySel("bankaccount-submit").click();

    // Step Three: Finished
    cy.getBySel("user-onboarding-dialog-title").should("contain", "Finished");
    cy.getBySel("user-onboarding-next").click();

    // Verify user is on main dashboard / home
    cy.getBySel("main").should("be.visible");

    // Sign out
    cy.getBySel("sidenav-signout").click();
    cy.location("pathname").should("include", "/signin");
  });

  it("should display validation errors on sign-in form for invalid inputs", () => {
    cy.visit("/signin");

    // Submit button should be disabled initially
    cy.getBySel("signin-submit").should("be.disabled");

    // Type invalid data
    cy.getBySel("signin-username").type("abc");
    cy.getBySel("signin-password").type("123");
    // Clear to trigger touched and error state
    cy.getBySel("signin-password").clear();

    cy.getBySel("signin-submit").should("be.disabled");
  });

  it("should display error notification on incorrect username or password", () => {
    cy.visit("/signin");

    cy.getBySel("signin-username").type("nonexistentuser");
    cy.getBySel("signin-password").type("wrongpassword");
    cy.getBySel("signin-submit").click();

    cy.getBySel("signin-error").should("be.visible");
    cy.getBySel("signin-error").should("contain", "Incorrect username or password");
  });

  it("should allow an existing user to log in and persist session", () => {
    // Seeded default user from database
    cy.database("find", "users", { username: "johndoe" }).then((user: any) => {
      expect(user).to.not.be.undefined;

      cy.visit("/signin");
      cy.getBySel("signin-username").type(user.username);
      cy.getBySel("signin-password").type(Cypress.env("defaultPassword") || "s3cret");
      cy.getBySel("signin-remember-me").find("input").check();
      cy.getBySel("signin-submit").click();

      // Skip or complete onboarding if present, or if user already has bank accounts
      cy.get("body").then(($body) => {
        if ($body.find("[data-test=user-onboarding-dialog]").length > 0) {
          cy.getBySel("user-onboarding-next").click();
          cy.getBySel("bankaccount-bankName-input").type("Bank");
          cy.getBySel("bankaccount-routingNumber-input").type("123456789");
          cy.getBySel("bankaccount-accountNumber-input").type("987654321");
          cy.getBySel("bankaccount-submit").click();
          cy.getBySel("user-onboarding-next").click();
        }
      });

      cy.location("pathname").should("equal", "/");
      cy.getBySel("sidenav-username").should("contain", user.username);

      // Verify session persistence by reloading the page
      cy.reload();
      cy.location("pathname").should("equal", "/");
      cy.getBySel("sidenav-username").should("contain", user.username);
    });
  });
});
