describe("User Settings", () => {
  beforeEach(() => {
    cy.task("db:seed");

    cy.server();
    cy.route("PATCH", "/users/*").as("updateUser");

    cy.loginByXstate("Katharina_Bernier");
    cy.visit("/user/settings");
  });

  it("should render the user settings form with initial user profile data", () => {
    cy.database("find", "users", { username: "Katharina_Bernier" }).then((user: any) => {
      cy.getBySel("user-settings-firstName-input").should("have.value", user.firstName);
      cy.getBySel("user-settings-lastName-input").should("have.value", user.lastName);
      cy.getBySel("user-settings-email-input").should("have.value", user.email);
      cy.getBySel("user-settings-phoneNumber-input").should("have.value", user.phoneNumber);
    });
  });

  it("should display validation errors for required fields when cleared", () => {
    cy.getBySel("user-settings-firstName-input").clear().blur();
    cy.contains("Enter a first name").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-lastName-input").clear().blur();
    cy.contains("Enter a last name").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-email-input").clear().blur();
    cy.contains("Enter an email address").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");

    cy.getBySel("user-settings-phoneNumber-input").clear().blur();
    cy.contains("Enter a phone number").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display validation error when entering an invalid email format", () => {
    cy.getBySel("user-settings-email-input").clear().type("invalid-email-format").blur();
    cy.contains("Must contain a valid email address").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should display validation error when entering an invalid phone number", () => {
    cy.getBySel("user-settings-phoneNumber-input").clear().type("abc-def-ghij").blur();
    cy.contains("Phone number is not valid").should("be.visible");
    cy.getBySel("user-settings-submit").should("be.disabled");
  });

  it("should update user settings successfully and persist updated data", () => {
    const updatedUser = {
      firstName: "Jane",
      lastName: "Doe",
      email: "jane.doe@example.com",
      phoneNumber: "617-555-0123",
    };

    cy.getBySel("user-settings-firstName-input").clear().type(updatedUser.firstName);
    cy.getBySel("user-settings-lastName-input").clear().type(updatedUser.lastName);
    cy.getBySel("user-settings-email-input").clear().type(updatedUser.email);
    cy.getBySel("user-settings-phoneNumber-input").clear().type(updatedUser.phoneNumber);

    cy.getBySel("user-settings-submit").should("not.be.disabled").click();

    cy.wait("@updateUser").its("status").should("equal", 204);

    cy.reload();

    cy.getBySel("user-settings-firstName-input").should("have.value", updatedUser.firstName);
    cy.getBySel("user-settings-lastName-input").should("have.value", updatedUser.lastName);
    cy.getBySel("user-settings-email-input").should("have.value", updatedUser.email);
    cy.getBySel("user-settings-phoneNumber-input").should("have.value", updatedUser.phoneNumber);
  });
});
