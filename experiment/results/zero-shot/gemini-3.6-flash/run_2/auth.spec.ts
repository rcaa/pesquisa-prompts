describe("User Authentication", () => {
  const defaultPassword = Cypress.env("defaultPassword") || "s3cret";

  beforeEach(() => {
    cy.task("db:seed");
  });

  describe("Sign Up", () => {
    it("should navigate to the sign up page from sign in page", () => {
      cy.visit("/signin");
      cy.getBySel("signup").click();
      cy.location("pathname").should("equal", "/signup");
      cy.getBySel("signup-title").should("be.visible").and("contain", "Sign Up");
    });

    it("should show validation errors when fields are touched and left empty or invalid", () => {
      cy.visit("/signup");

      cy.getBySel("signup-first-name").focus().blur();
      cy.get("#firstName-helper-text").should("contain", "First Name is required");

      cy.getBySel("signup-last-name").focus().blur();
      cy.get("#lastName-helper-text").should("contain", "Last Name is required");

      cy.getBySel("signup-username").focus().blur();
      cy.get("#username-helper-text").should("contain", "Username is required");

      cy.getBySel("signup-password").focus().blur();
      cy.get("#password-helper-text").should("contain", "Enter your password");

      cy.getBySel("signup-password").type("123").blur();
      cy.get("#password-helper-text").should("contain", "Password must contain at least 4 characters");

      cy.getBySel("signup-confirmPassword").focus().blur();
      cy.get("#confirmPassword-helper-text").should("contain", "Confirm your password");

      cy.getBySel("signup-password").clear().type("password123");
      cy.getBySel("signup-confirmPassword").type("differentPassword").blur();
      cy.get("#confirmPassword-helper-text").should("contain", "Password does not match");

      cy.getBySel("signup-submit").should("be.disabled");
    });

    it("should successfully register a new user and allow them to sign in", () => {
      const newUser = {
        firstName: "Test",
        lastName: "User",
        username: "testuser123",
        password: "password123",
      };

      cy.visit("/signup");

      cy.getBySel("signup-first-name").type(newUser.firstName);
      cy.getBySel("signup-last-name").type(newUser.lastName);
      cy.getBySel("signup-username").type(newUser.username);
      cy.getBySel("signup-password").type(newUser.password);
      cy.getBySel("signup-confirmPassword").type(newUser.password);

      cy.getBySel("signup-submit").should("not.be.disabled").click();

      cy.location("pathname").should("equal", "/signin");

      cy.getBySel("signin-username").type(newUser.username);
      cy.getBySel("signin-password").type(newUser.password);
      cy.getBySel("signin-submit").click();

      cy.getBySel("user-onboarding-dialog").should("be.visible");
      cy.getBySel("user-onboarding-dialog-title").should(
        "contain",
        "Get Started with Real World App"
      );
    });
  });

  describe("Sign In", () => {
    it("should show validation errors when form fields are blurred empty", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").focus().blur();
      cy.get("#username-helper-text").should("contain", "Username is required");

      cy.getBySel("signin-password").focus().blur();
      cy.get("#password-helper-text").should("contain", "Enter your password");

      cy.getBySel("signin-submit").should("be.disabled");
    });

    it("should display error alert given invalid credentials", () => {
      cy.visit("/signin");

      cy.getBySel("signin-username").type("non_existent_user");
      cy.getBySel("signin-password").type("invalid_password");
      cy.getBySel("signin-submit").click();

      cy.getBySel("signin-error")
        .should("be.visible")
        .and("contain", "Incorrect username or password.");
    });

    it("should log in successfully with valid credentials", () => {
      cy.database("find", "users").then((user: any) => {
        cy.visit("/signin");

        cy.getBySel("signin-username").type(user.username);
        cy.getBySel("signin-password").type(defaultPassword);
        cy.getBySel("signin-submit").click();

        cy.location("pathname").should("equal", "/");
        cy.getBySel("sidenav-username").should("contain", user.username);
      });
    });

    it("should support checking remember me option when logging in", () => {
      cy.database("find", "users").then((user: any) => {
        cy.visit("/signin");

        cy.getBySel("signin-username").type(user.username);
        cy.getBySel("signin-password").type(defaultPassword);
        cy.getBySel("signin-remember-me").find("input").check();
        cy.getBySel("signin-submit").click();

        cy.location("pathname").should("equal", "/");
        cy.getBySel("sidenav-username").should("contain", user.username);
      });
    });
  });

  describe("Sign Out", () => {
    it("should log out an authenticated user from side navigation", () => {
      cy.database("find", "users").then((user: any) => {
        cy.loginByApi(user.username, defaultPassword);
        cy.visit("/");

        cy.getBySel("sidenav-signout").click();
        cy.location("pathname").should("equal", "/signin");
      });
    });

    it("should log out from onboarding dialog for a newly created user without bank accounts", () => {
      const newUser = {
        firstName: "Onboard",
        lastName: "Tester",
        username: "onboard_user",
        password: "password123",
      };

      cy.visit("/signup");
      cy.getBySel("signup-first-name").type(newUser.firstName);
      cy.getBySel("signup-last-name").type(newUser.lastName);
      cy.getBySel("signup-username").type(newUser.username);
      cy.getBySel("signup-password").type(newUser.password);
      cy.getBySel("signup-confirmPassword").type(newUser.password);
      cy.getBySel("signup-submit").click();

      cy.getBySel("signin-username").type(newUser.username);
      cy.getBySel("signin-password").type(newUser.password);
      cy.getBySel("signin-submit").click();

      cy.getBySel("user-onboarding-dialog").should("be.visible");
      cy.getBySel("user-onboarding-logout").click();

      cy.location("pathname").should("equal", "/signin");
    });
  });

  describe("Session & Redirection", () => {
    it("should redirect unauthenticated users visiting protected routes to /signin", () => {
      cy.visit("/bankaccounts");
      cy.location("pathname").should("equal", "/signin");
    });

    it("should persist user authentication session across page reloads", () => {
      cy.database("find", "users").then((user: any) => {
        cy.loginByApi(user.username, defaultPassword);
        cy.visit("/");

        cy.getBySel("sidenav-username").should("contain", user.username);

        cy.reload();

        cy.location("pathname").should("equal", "/");
        cy.getBySel("sidenav-username").should("contain", user.username);
      });
    });
  });
});
